import { UserError } from "../lib/errors.js";
import { getTtsEngine } from "../lib/settings.js";

const TTS_LABELS = /(ခေါင်းစဉ်|Hook|အဓိကအချက်များ|အခန်းလိုက်\s*အကျဉ်း|နိဂုံး|အနှစ်ချုပ်|အကျဉ်းချုပ်)\s*[:：]/gu;

export function recapToSpeech(text = "", maxChars = 3000) {
  let out = String(text)
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .replace(/[\uFE0F\u200D]/g, "")
    .replace(TTS_LABELS, " ")
    .replace(/^\s*(?:[-*•–—]+|\d+[.)])\s*/gmu, "")
    .replace(/\[(.*?)\]\(.*?\)/g, "$1")
    .replace(/[*_`#>|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (out.length > maxChars) {
    const cut = out.lastIndexOf("။", maxChars);
    out = cut > maxChars * 0.5 ? out.slice(0, cut + 1) : out.slice(0, maxChars);
  }
  return out;
}

export function pickTtsProvider(env) {
  const pref = String(env.TTS_PROVIDER || "auto").toLowerCase();
  if (pref !== "auto") return pref;
  if (env.TTS_WORKER_URL) return "worker";
  if (env.AZURE_SPEECH_KEY && env.AZURE_SPEECH_REGION) return "azure";
  if (env.GOOGLE_TTS_API_KEY) return "google";
  if (env.CHATANYWHERE_API_KEY) return "chatanywhere";
  return "none";
}

export function escapeXml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildSsml(text, voice = "my-MM-NilarNeural", lang = "my-MM") {
  return [
    '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="' + lang + '">',
    `<voice name="${escapeXml(voice)}">${escapeXml(text)}</voice>`,
    "</speak>",
  ].join("");
}

export async function synthesize(env, text) {
  const script = recapToSpeech(text, Number(env.TTS_MAX_CHARS || 3000));
  if (!script) throw new UserError("အသံထွက်ရန် စာသား မရှိပါ။", "TTS_EMPTY");

  const engine = await getTtsEngine(env);
  const pref = String(env.TTS_PROVIDER || "auto").toLowerCase();
  if (pref === "engine" || (pref === "auto" && engine.url)) {
    return viaEngine(engine, script);
  }

  const provider = pickTtsProvider(env);
  if (provider === "worker") return viaWorker(env, script);
  if (provider === "azure") return viaAzure(env, script);
  if (provider === "google") return viaGoogle(env, script);
  if (provider === "chatanywhere") return viaChatanywhere(env, script);
  throw new UserError("TTS ဝန်ဆောင်မှု မသတ်မှတ်ထားပါ။", "TTS_DISABLED");
}

async function viaWorker(env, script) {
  const base = env.TTS_WORKER_URL.replace(/\/+$/, "");
  const res = await fetch(`${base}/api/tts`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: script,
      engine: env.TTS_WORKER_ENGINE || "edge",
      speed: Number(env.TTS_SPEED || 1),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("tts worker error", res.status, detail.slice(0, 300));
    throw new UserError("အသံ ထုတ်လုပ်မှု မအောင်မြင်ပါ။ (TTS Worker)", "TTS_FAILED");
  }

  return {
    bytes: new Uint8Array(await res.arrayBuffer()),
    contentType: res.headers.get("content-type") || "audio/mpeg",
    voiceLabel: "မြန်မာသံ",
    provider: "worker",
  };
}

async function viaAzure(env, script) {
  const voice = env.TTS_VOICE || "my-MM-NilarNeural";
  const region = env.AZURE_SPEECH_REGION;
  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": env.AZURE_SPEECH_KEY,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "tg-recap-bot",
    },
    body: buildSsml(script, voice),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("azure tts error", res.status, detail.slice(0, 300));
    throw new UserError("အသံ ထုတ်လုပ်မှု မအောင်မြင်ပါ။ (Azure TTS)", "TTS_FAILED");
  }

  return {
    bytes: new Uint8Array(await res.arrayBuffer()),
    contentType: "audio/mpeg",
    voiceLabel: "မြန်မာသံ နီလာ",
    provider: "azure",
  };
}

async function viaGoogle(env, script) {
  const voice = env.TTS_VOICE_GOOGLE || "my-MM-Standard-A";
  const res = await fetch(
    `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(env.GOOGLE_TTS_API_KEY)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        input: { text: script },
        voice: { languageCode: "my-MM", name: voice },
        audioConfig: { audioEncoding: "MP3", speakingRate: 1 },
      }),
    },
  );

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("google tts error", res.status, detail.slice(0, 300));
    throw new UserError("အသံ ထုတ်လုပ်မှု မအောင်မြင်ပါ။ (Google TTS)", "TTS_FAILED");
  }

  const data = await res.json();
  if (!data.audioContent) throw new UserError("အသံ ထုတ်လုပ်မှု မအောင်မြင်ပါ။", "TTS_FAILED");

  return {
    bytes: base64ToBytes(data.audioContent),
    contentType: "audio/mpeg",
    voiceLabel: "မြန်မာသံ",
    provider: "google",
  };
}

async function viaChatanywhere(env, script) {
  const base = (env.CHATANYWHERE_BASE_URL || "https://api.chatanywhere.tech/v1").replace(/\/+$/, "");
  const res = await fetch(`${base}/audio/speech`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env.CHATANYWHERE_API_KEY}`,
    },
    body: JSON.stringify({
      model: env.CHATANYWHERE_TTS_MODEL || "tts-1",
      voice: env.TTS_VOICE_CHATANYWHERE || "nova",
      input: script,
      response_format: "mp3",
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("chatanywhere tts error", res.status, detail.slice(0, 300));
    throw new UserError("အသံ ထုတ်လုပ်မှု မအောင်မြင်ပါ။", "TTS_FAILED");
  }

  return {
    bytes: new Uint8Array(await res.arrayBuffer()),
    contentType: "audio/mpeg",
    voiceLabel: "မြန်မာသံ (AI)",
    provider: "chatanywhere",
  };
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

async function viaEngine(engine, script) {
  const base = engine.url.replace(/\/+$/, "");
  const url = base.endsWith("/tts") ? base : `${base}/tts`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      text: script,
      voice: engine.voice || "my-MM-NilarNeural",
      rate: engine.rate || "+0%",
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("tts engine error", res.status, detail.slice(0, 300));
    throw new UserError("အသံ ထုတ်လုပ်မှု မအောင်မြင်ပါ။ (TTS engine)", "TTS_FAILED");
  }

  const contentType = res.headers.get("content-type") || "audio/mpeg";
  if (!/^audio\//i.test(contentType)) {
    console.error("tts engine returned", contentType);
    throw new UserError("TTS engine မှ အသံဖိုင် မပြန်ပါ။", "TTS_FAILED");
  }

  return {
    bytes: new Uint8Array(await res.arrayBuffer()),
    contentType,
    voiceLabel: engine.voice || "မြန်မာသံ",
    provider: "engine",
  };
}

export async function probeEngine(engine) {
  const base = engine.url.replace(/\/+$/, "");
  const url = base.endsWith("/tts") ? base : `${base}/tts`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        text: "စမ်းသပ်",
        voice: engine.voice || "my-MM-NilarNeural",
        rate: "+0%",
      }),
    });
    const contentType = res.headers.get("content-type") || "";
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}` };
    if (!/^audio\//i.test(contentType)) return { ok: false, detail: `content-type: ${contentType || "unknown"}` };
    const size = (await res.arrayBuffer()).byteLength;
    if (size < 500) return { ok: false, detail: `audio နည်းလွန်း (${size} bytes)` };
    return { ok: true, detail: `${size} bytes` };
  } catch (err) {
    return { ok: false, detail: err?.message || "network error" };
  }
}

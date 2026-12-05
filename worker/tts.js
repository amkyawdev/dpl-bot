var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/index.js
var CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "Content-Type, Authorization",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-max-age": "86400"
};
var json = /* @__PURE__ */ __name((body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", ...CORS }
}), "json");
var audio = /* @__PURE__ */ __name((bytes, mime, extra = {}) => new Response(bytes, {
  headers: {
    "content-type": mime,
    "cache-control": "no-store",
    "access-control-expose-headers": "x-tts-engine, x-tts-voice, x-tts-requested-voice",
    ...CORS,
    ...extra
  }
}), "audio");
var fail = /* @__PURE__ */ __name((message, status = 400, detail) => json({ error: message, detail }, status), "fail");
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === "/health") {
      return json({ status: "ok", service: "tts-proxy", version: "3.0.0", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
    }
    if (request.method === "POST" && url.pathname === "/api/proxy") {
      return proxyProvider(request, env);
    }
    if (request.method === "POST" && url.pathname === "/api/tts") {
      return offlineTts(request, env);
    }
    return fail("Not found", 404, url.pathname);
  }
};
async function proxyProvider(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid JSON body");
  }
  const text = (body.text || "").toString().trim();
  if (!text) return fail("Text is required");
  const kind = body.kind || providerKind(body.provider);
  const key = (body.apiKey || "").toString();
  const model = (body.model || "").toString();
  const voice = (body.voice || "").toString();
  const locale = (body.locale || "my-MM").toString();
  const speed = Number(body.speed) || 1;
  try {
    switch (kind) {
      case "gemini":
        return await geminiTts({ key, model, voice, text });
      case "elevenLabs":
        return await elevenLabsTts({ key, model, voice, text, speed });
      case "googleCloud":
        return await googleCloudTts({ key, voice, locale, text, speed });
      case "openAiCompatible":
        return await openAiTts({ key, model, voice, text, speed, baseUrl: body.baseUrl });
      case "azure":
        return await azureTts({ key, voice, locale, text, speed, baseUrl: body.baseUrl });
      default:
        return fail(`Unsupported provider kind: ${kind}`);
    }
  } catch (error) {
    return fail("Provider call failed", 502, String(error && error.message ? error.message : error));
  }
}
__name(proxyProvider, "proxyProvider");
function providerKind(provider) {
  if (provider === "elevenlabs") return "elevenLabs";
  if (provider === "google-cloud") return "googleCloud";
  if (provider === "openai-compatible") return "openAiCompatible";
  if (provider === "azure") return "azure";
  return "gemini";
}
__name(providerKind, "providerKind");
async function geminiTts({ key, model, voice, text }) {
  if (!key) return fail("Missing API key", 401);
  const name = model || "gemini-3.8-flash-tts";
  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Say in Burmese: ${text}`
              }
            ]
          }
        ],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { voice: voice || "Kore" } }
        }
      })
    }
  );
  if (!resp.ok) return upstreamError(resp);
  const data = await resp.json();
  const part = data?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData || p.inline_data);
  const inline = part?.inlineData || part?.inline_data;
  if (!inline?.data) return fail("Provider returned no audio", 502);
  const rate = Number(/rate=(\d+)/.exec(inline.mimeType || "")?.[1] || 24e3);
  const bytes = base64ToBytes(inline.data);
  const isRiff = bytes.length > 12 && bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70;
  return audio(isRiff ? bytes : pcmToWav(bytes, rate), "audio/wav");
}
__name(geminiTts, "geminiTts");
async function elevenLabsTts({ key, model, voice, text, speed }) {
  if (!key) return fail("Missing API key", 401);
  const resp = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice || "21m00Tcm4TlvDq8ikWAM")}?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
      body: JSON.stringify({
        text,
        model_id: model || "eleven_v3",
        .../(^eleven_v3|^eleven_turbo|^eleven_flash)/.test(model || "eleven_v3") ? { language_code: "my" } : {},
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          speed: Math.min(1.2, Math.max(0.7, speed))
        }
      })
    }
  );
  if (!resp.ok) return upstreamError(resp);
  return audio(await resp.arrayBuffer(), "audio/mpeg");
}
__name(elevenLabsTts, "elevenLabsTts");
async function googleCloudTts({ key, voice, locale, text, speed }) {
  if (!key) return fail("Missing API key", 401);
  const resp = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      input: { text },
      voice: { languageCode: locale || "my-MM", name: voice || "my-MM-Standard-A" },
      audioConfig: { audioEncoding: "MP3", speakingRate: Math.min(4, Math.max(0.25, speed)) }
    })
  });
  if (!resp.ok) return upstreamError(resp);
  const data = await resp.json();
  if (!data.audioContent) return fail("Provider returned no audio", 502);
  return audio(base64ToBytes(data.audioContent), "audio/mpeg");
}
__name(googleCloudTts, "googleCloudTts");
async function openAiTts({ key, model, voice, text, speed, baseUrl }) {
  if (!key) return fail("Missing API key", 401);
  const base = (baseUrl || "https://api.openai.com/v1").replace(/\/+$/, "");
  const resp = await fetch(`${base}/audio/speech`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({
      model: model || "tts-1",
      input: text,
      voice: voice || "alloy",
      speed: Math.min(4, Math.max(0.25, speed)),
      response_format: "mp3"
    })
  });
  if (!resp.ok) return upstreamError(resp);
  return audio(await resp.arrayBuffer(), "audio/mpeg");
}
__name(openAiTts, "openAiTts");
async function azureTts({ key, voice, locale, text, speed, baseUrl }) {
  if (!key) return fail("Missing API key", 401);
  const base = (baseUrl || "https://southeastasia.tts.speech.microsoft.com").replace(/\/+$/, "");
  const rate = Math.round((speed - 1) * 100);
  const ssml = `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${locale || "my-MM"}'><voice name='${voice || "my-MM-ThihaNeural"}'><prosody rate='${rate >= 0 ? "+" : ""}${rate}%'>${escapeXml(text)}</prosody></voice></speak>`;
  const resp = await fetch(`${base}/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": key,
      "content-type": "application/ssml+xml",
      "x-microsoft-outputformat": "audio-24khz-48kbitrate-mono-mp3"
    },
    body: ssml
  });
  if (!resp.ok) return upstreamError(resp);
  return audio(await resp.arrayBuffer(), "audio/mpeg");
}
__name(azureTts, "azureTts");
async function upstreamError(resp) {
  let detail;
  try {
    const data = await resp.json();
    detail = data?.error?.message || data?.detail || JSON.stringify(data).slice(0, 300);
  } catch {
    detail = (await resp.text().catch(() => "")).slice(0, 300);
  }
  return json({ error: "Provider error", status: resp.status, detail }, resp.status);
}
__name(upstreamError, "upstreamError");
async function offlineTts(request, env) {
  let body;
  try {
    body = await request.json();
  } catch {
    return fail("Invalid JSON body");
  }
  const text = (body.text || "").toString().trim();
  if (!text) return fail("Text is required");
  const engine = (body.engine || "edge").toString();
  const speed = Number(body.speed) || 1;
  if (engine === "edge") return edgeTts({ text, voice: body.voice, speed });
  if (engine === "facebook") return facebookTts({ text, voice: body.voice, env });
  return fail(`Unknown engine: ${engine}`);
}
__name(offlineTts, "offlineTts");
async function edgeTts({ text, voice, speed }) {
  const burmese = await googleTts(text, "my");
  if (burmese) {
    return audio(burmese, "audio/mpeg", {
      "x-tts-engine": "google",
      "x-tts-voice": "my-MM",
      "x-tts-requested-voice": (voice || "my-MM").toString()
    });
  }
  const english = await googleTts(text, "en");
  if (english) {
    return audio(english, "audio/mpeg", {
      "x-tts-engine": "google",
      "x-tts-voice": "en",
      "x-tts-requested-voice": (voice || "my-MM").toString()
    });
  }
  return fail("Offline voice unavailable", 502);
}
__name(edgeTts, "edgeTts");
async function googleTts(text, lang) {
  try {
    const chunks = [];
    for (let i = 0; i < text.length; i += 180) chunks.push(text.slice(i, i + 180));
    const buffers = [];
    for (const chunk of chunks) {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${lang}&q=${encodeURIComponent(chunk)}`;
      const resp = await fetch(url, {
        headers: {
          "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
          referer: "https://translate.google.com/"
        }
      });
      if (!resp.ok) return null;
      buffers.push(new Uint8Array(await resp.arrayBuffer()));
    }
    const total = buffers.reduce((sum, b) => sum + b.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const b of buffers) {
      out.set(b, offset);
      offset += b.length;
    }
    return out;
  } catch {
    return null;
  }
}
__name(googleTts, "googleTts");
async function facebookTts({ text, voice, env }) {
  if (!env.HF_TOKEN) {
    return fail("HF_TOKEN is not configured on this Worker", 501);
  }
  const model = (voice || "facebook/mms-tts-mya").toString();
  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${env.HF_TOKEN}`
  };
  const attempt = /* @__PURE__ */ __name(async (name) => fetch(`https://router.huggingface.co/hf-inference/models/${name}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ inputs: text })
  }), "attempt");
  let resp = await attempt(model);
  if (!resp.ok && model !== "facebook/mms-tts-eng") {
    resp = await attempt("facebook/mms-tts-eng");
  }
  if (!resp.ok) return upstreamError(resp);
  const mime = resp.headers.get("content-type") || "audio/flac";
  return audio(await resp.arrayBuffer(), mime);
}
__name(facebookTts, "facebookTts");
function pcmToWav(pcm, sampleRate) {
  const channels = 1;
  const bits = 16;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);
  const write = /* @__PURE__ */ __name((offset, value) => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  }, "write");
  write(0, "RIFF");
  view.setUint32(4, 36 + pcm.length, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * (bits / 8), true);
  view.setUint16(32, channels * (bits / 8), true);
  view.setUint16(34, bits, true);
  write(36, "data");
  view.setUint32(40, pcm.length, true);
  const out = new Uint8Array(44 + pcm.length);
  out.set(new Uint8Array(header), 0);
  out.set(pcm, 44);
  return out;
}
__name(pcmToWav, "pcmToWav");
function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
__name(base64ToBytes, "base64ToBytes");
function escapeXml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}
__name(escapeXml, "escapeXml");
export {
  index_default as default
};
//# sourceMappingURL=index.js.map

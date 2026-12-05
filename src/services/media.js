import { UserError } from "../lib/errors.js";

const UA = "Mozilla/5.0 (compatible; tg-recap-bot/1.0)";

export async function resolveMedia(env, target) {
  const failures = [];

  if (env.COBALT_API_URL) {
    try {
      return await viaCobalt(env, target);
    } catch (err) {
      failures.push(`cobalt: ${err.message}`);
    }
  }

  if (target.platform === "tiktok") {
    try {
      return await viaTikwm(target);
    } catch (err) {
      failures.push(`tikwm: ${err.message}`);
    }
  }

  if (target.platform === "youtube" && env.PIPED_API_URL) {
    try {
      return await viaPiped(env, target);
    } catch (err) {
      failures.push(`piped: ${err.message}`);
    }
  }

  console.error("resolve failed:", failures.join(" | ") || "no resolver configured");
  throw new UserError(
    "ဗီဒီယို ရယူ၍ မရပါ။ လင့်ခ် မှန်/မမှန် စစ်ပြီး ခဏနေမှ ပြန်ကြိုးစားပါ။",
    "RESOLVE_FAILED",
  );
}

export async function downloadMedia(env, url) {
  const res = await fetch(url, {
    headers: { "user-agent": UA },
    redirect: "follow",
  });
  if (!res.ok) {
    throw new UserError("မီဒီယာ ဒေါင်းလုဒ် မအောင်မြင်ပါ။ ခဏနေမှ ပြန်ကြိုးစားပါ။", "DOWNLOAD_FAILED");
  }

  const limitMb = Number(env.MAX_AUDIO_MB || 24);
  const declared = Number(res.headers.get("content-length") || 0);
  if (declared && declared > limitMb * 1024 * 1024) {
    throw new UserError(
      `ဗီဒီယို ကြီးလွန်းသည် (${(declared / 1024 / 1024).toFixed(1)} MB)။ မိနစ် ၂၀ အောက် ဗီဒီယို သုံးပါ။`,
      "AUDIO_TOO_LARGE",
    );
  }

  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > limitMb * 1024 * 1024) {
    throw new UserError("ဗီဒီယို ကြီးလွန်းသည်။ မိနစ် ၂၀ အောက် ဗီဒီယို သုံးပါ။", "AUDIO_TOO_LARGE");
  }

  const contentType = res.headers.get("content-type") || "application/octet-stream";
  if (!/^(audio|video|application\/octet-stream)/i.test(contentType)) {
    throw new UserError("ဗီဒီယို ဖိုင် ရယူ၍ မရပါ။ ခဏနေမှ ပြန်ကြိုးစားပါ။", "BAD_MEDIA");
  }

  return { bytes, contentType };
}

export function isVideo({ contentType, url }) {
  if (/^video\//i.test(contentType || "")) return true;
  if (/^audio\//i.test(contentType || "")) return false;
  return /\.(mp4|mov|webm)(\?|$)/i.test(url || "");
}

async function viaCobalt(env, target) {
  const headers = { accept: "application/json", "content-type": "application/json" };
  if (env.COBALT_API_KEY) headers.authorization = `Api-Key ${env.COBALT_API_KEY}`;

  const isTikTok = target.platform === "tiktok";
  const res = await fetch(env.COBALT_API_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({
      url: target.url,
      downloadMode: isTikTok ? "auto" : "audio",
      audioFormat: "mp3",
      audioBitrate: "64",
      videoQuality: "720",
      filenameStyle: "basic",
    }),
  });
  if (!res.ok) throw new Error(`http ${res.status}`);

  const data = await res.json();
  if (data.status === "error" || !data.url) throw new Error(data.error?.code || "no url");

  return {
    url: data.url,
    title: cleanFilename(data.filename),
    durationSec: null,
    kind: isTikTok ? "video" : "audio",
    via: "cobalt",
  };
}

async function viaTikwm(target) {
  const api = new URL("https://www.tikwm.com/api/");
  api.searchParams.set("url", target.url);
  api.searchParams.set("hd", "1");

  const res = await fetch(api, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`http ${res.status}`);

  const data = await res.json();
  if (data.code !== 0 || !data.data?.play) throw new Error(data.msg || "no play url");

  return {
    url: data.data.play,
    title: data.data.title || null,
    durationSec: data.data.duration || null,
    kind: "video",
    via: "tikwm",
  };
}

async function viaPiped(env, target) {
  const base = env.PIPED_API_URL.replace(/\/+$/, "");
  const res = await fetch(`${base}/streams/${target.id}`, { headers: { "user-agent": UA } });
  if (!res.ok) throw new Error(`http ${res.status}`);

  const data = await res.json();
  const audio = (data.audioStreams || [])
    .filter((s) => s.url)
    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
  if (!audio) throw new Error("no audio stream");

  return {
    url: audio.url,
    title: data.title || null,
    durationSec: data.duration || null,
    kind: "audio",
    via: "piped",
  };
}

function cleanFilename(name) {
  if (!name) return null;
  return name.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_-]+/g, " ").trim() || null;
}

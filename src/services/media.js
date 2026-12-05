import { UserError } from "../lib/errors.js";
import { getResolver } from "../lib/settings.js";

const UA = "Mozilla/5.0 (compatible; tg-recap-bot/1.0)";

export async function resolveMedia(env, target) {
  const resolver = await getResolver(env);
  const failures = [];

  if (resolver.cobaltUrl) {
    try {
      return await viaCobalt(resolver, target);
    } catch (err) {
      failures.push(`cobalt: ${err.message}`);
    }
  }

  if (target.platform === "tiktok") {
    try {
      return await viaTikwm(target);
    } catch (err) {
      failures.push(`tikwm: ${err.message}`);
      if (/free api limit/i.test(err.message)) {
        throw new UserError(
          "TikTok download service ၏ နေ့စဉ် အကြိမ်ရေ ပြည့်နေပါသည်။ ခဏနေမှ ပြန်ကြိုးစားပါ သို့မဟုတ် Admin ကို ဆက်သွယ်ပါ။",
          "TIKTOK_LIMIT",
        );
      }
    }
  }

  if (target.platform === "youtube" && resolver.pipedUrl) {
    try {
      return await viaPiped(resolver, target);
    } catch (err) {
      failures.push(`piped: ${err.message}`);
    }
  }

  console.error("resolve failed:", failures.join(" | ") || "no resolver configured");

  if (target.platform === "youtube") {
    throw new UserError(
      "YouTube ဒေါင်းလုဒ်အတွက် download service (cobalt/Piped) မရှိသေးပါ။ Admin ကို ဆက်သွယ်ပါ။",
      "YOUTUBE_RESOLVER",
    );
  }
  throw new UserError("ဗီဒီယို ရယူ၍ မရပါ။ ခဏနေမှ ပြန်ကြိုးစားပါ။", "RESOLVE_FAILED");
}

export async function downloadMedia(env, url) {
  const host = (() => { try { return new URL(url).hostname; } catch { return ""; } })();
  const headers = {
    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
    accept: "*/*",
  };
  if (/tiktok/i.test(host)) headers.referer = "https://www.tiktok.com/";

  const res = await fetch(url, { headers, redirect: "follow" });
  if (!res.ok) {
    console.error("download failed", res.status, host);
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

async function viaCobalt(resolver, target) {
  const headers = { accept: "application/json", "content-type": "application/json" };
  if (resolver.cobaltKey) headers.authorization = `Api-Key ${resolver.cobaltKey}`;

  const isTikTok = target.platform === "tiktok";
  const res = await fetch(resolver.cobaltUrl, {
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

  let lastError = "no play url";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const res = await fetch(api, { headers: { "user-agent": UA } });
    if (!res.ok) {
      lastError = `http ${res.status}`;
    } else {
      const data = await res.json();
      if (data.code === 0 && data.data?.play) {
        return {
          url: data.data.play,
          title: data.data.title || null,
          durationSec: data.data.duration || null,
          kind: "video",
          via: "tikwm",
        };
      }
      lastError = data.msg || "no play url";
      if (!/free api limit/i.test(lastError)) break;
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 1200));
  }
  throw new Error(lastError);
}

async function viaPiped(resolver, target) {
  const base = resolver.pipedUrl.replace(/\/+$/, "");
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

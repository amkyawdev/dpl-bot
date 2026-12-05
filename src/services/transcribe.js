import { UserError } from "../lib/errors.js";

const MB = 1024 * 1024;

export async function transcribe(env, bytes, contentType) {
  const sizeMb = bytes.byteLength / MB;
  const provider = String(env.TRANSCRIBE_PROVIDER || "auto").toLowerCase();
  const aiCapMb = Number(env.WORKERS_AI_MAX_MB || 4);
  const canUseWorkersAi = Boolean(env.AI) && provider !== "chatanywhere" && sizeMb <= aiCapMb;

  if (canUseWorkersAi) {
    try {
      return await viaWorkersAi(env, bytes);
    } catch (err) {
      console.error("workers-ai stt failed:", err?.message || err);
      if (provider === "workers-ai") throw err;
    }
  }

  return viaChatanywhere(env, bytes, contentType);
}

async function viaWorkersAi(env, bytes) {
  const model = env.WHISPER_MODEL || "@cf/openai/whisper-large-v3-turbo";
  const output = await env.AI.run(model, { audio: Array.from(new Uint8Array(bytes)) });
  return {
    text: output.text || "",
    language: output.language || null,
    durationSec: output.transcription_info?.duration ?? null,
    via: "workers-ai",
  };
}

async function viaChatanywhere(env, bytes, contentType) {
  const base = (env.CHATANYWHERE_BASE_URL || "https://api.chatanywhere.tech/v1").replace(/\/+$/, "");
  const form = new FormData();
  form.set("model", env.CHATANYWHERE_WHISPER_MODEL || "whisper-1");
  form.set("response_format", "verbose_json");
  form.set("file", new Blob([bytes], { type: contentType || "audio/mpeg" }), "media");

  const res = await fetch(`${base}/audio/transcriptions`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.CHATANYWHERE_API_KEY}` },
    body: form,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("chatanywhere whisper error", res.status, detail.slice(0, 300));
    if (res.status === 401 || res.status === 403) {
      throw new UserError(
        "အသံမှ စာသားပြောင်းရန် ခွင့်ပြုချက် မရှိပါ။ Key တွင် Whisper ပါဝင်မှု စစ်ပါ။",
        "STT_FORBIDDEN",
      );
    }
    throw new UserError("အသံမှ စာသား ပြောင်း၍ မရပါ။ ခဏနေမှ ပြန်ကြိုးစားပါ။", "STT_FAILED");
  }

  const data = await res.json();
  return {
    text: data.text || "",
    language: data.language || null,
    durationSec: data.duration ?? null,
    via: "chatanywhere",
  };
}

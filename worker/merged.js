import bot from "../src/index.js";
import { synthesizeNilar } from "./nilar.js";
import { synthesizeHf } from "./hf-tts.js";
import { wavToMp3 } from "./wav.js";
import ttsWorker from "./tts.js";

export { QuotaDO } from "./quota-do.js";

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "Content-Type, Authorization",
  "access-control-allow-methods": "GET, POST, OPTIONS",
};

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    if (pathname === "/webhook") return bot.fetch(request, env, ctx);

    if (pathname === "/api/tts" && request.method === "POST") {
      const copy = request.clone();
      let body = null;
      try { body = await copy.json(); } catch {}
      if (body && body.engine === "hf") {
        try {
          const result = await synthesizeHf(env.HF_TTS_URL, String(body.text || ""), env.HF_TOKEN);
          const isWav = /wav/i.test(result.contentType) || (result.bytes[0] === 0x52 && result.bytes[1] === 0x49);
          const audio = isWav ? wavToMp3(result.bytes) : result.bytes;
          return new Response(audio, {
            headers: { ...CORS, "content-type": "audio/mpeg", "x-tts-engine": "hf" },
          });
        } catch (err) {
          return new Response(`hf tts failed: ${err?.message || err}`, { status: 502, headers: CORS });
        }
      }

      if (body && body.engine === "nilar") {
        try {
          const audio = await Promise.race([
            synthesizeNilar(String(body.text || ""), body.voice || "my-MM-NilarNeural", body.rate || "+0%"),
            new Promise((_, reject) => setTimeout(() => reject(new Error("edge tts timeout")), 20000)),
          ]);
          if (!audio.length) return new Response("no audio", { status: 502, headers: CORS });
          return new Response(audio, {
            headers: { ...CORS, "content-type": "audio/mpeg", "x-tts-engine": "edge" },
          });
        } catch (err) {
          return new Response(`edge tts failed: ${err?.message || err}`, { status: 502, headers: CORS });
        }
      }
    }

    return ttsWorker.fetch(request, env, ctx);
  },
};

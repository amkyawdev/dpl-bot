import bot from "../src/index.js";
import { synthesizeNilar } from "./nilar.js";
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

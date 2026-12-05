import bot from "../src/index.js";
import ttsWorker from "./tts.js";

export { QuotaDO } from "./quota-do.js";

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === "/webhook") return bot.fetch(request, env, ctx);
    return ttsWorker.fetch(request, env, ctx);
  },
};

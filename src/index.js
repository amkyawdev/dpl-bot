import { handleCallback } from "./handlers/callbacks.js";
import { handleCommand } from "./handlers/commands.js";
import { handleMessage } from "./handlers/message.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "GET" && (url.pathname === "/" || url.pathname === "/health")) {
      return json({ ok: true, service: "tg-recap-bot" });
    }

    if (url.pathname !== "/webhook") {
      return new Response("Not found", { status: 404 });
    }
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    const secret = request.headers.get("x-telegram-bot-api-secret-token");
    if (!env.TELEGRAM_WEBHOOK_SECRET || secret !== env.TELEGRAM_WEBHOOK_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    let update;
    try {
      update = await request.json();
    } catch {
      return new Response("Bad request", { status: 400 });
    }

    // Acknowledge immediately: Telegram retries when a webhook is slow.
    ctx.waitUntil(route(env, update));
    return new Response("ok");
  },
};

async function route(env, update) {
  try {
    if (update.callback_query) {
      await handleCallback(env, update.callback_query);
      return;
    }

    const msg = update.message || update.edited_message;
    if (!msg || msg.from?.is_bot) return;

    const text = msg.text || "";
    if (text.startsWith("/")) {
      const command = text.split(/\s+/)[0].split("@")[0].toLowerCase();
      await handleCommand(env, msg, command);
      return;
    }

    await handleMessage(env, msg);
  } catch (err) {
    console.error("update failed:", err?.stack || err);
  }
}

function json(data) {
  return new Response(JSON.stringify(data), {
    headers: { "content-type": "application/json" },
  });
}

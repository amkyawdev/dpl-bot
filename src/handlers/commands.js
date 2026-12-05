import { escapeHtml } from "../lib/text.js";
import { probeEngine } from "../services/tts.js";
import { sendMessage } from "../lib/telegram.js";
import { isAdmin, readQuota } from "../lib/quota.js";
import {
  getGlobalModel,
  getResolver,
  getTtsEngine,
  setGlobalModel,
  setResolver,
  setTtsEngine,
} from "../lib/settings.js";
import {
  accountText,
  adminKeyboard,
  adminText,
  helpText,
  menuKeyboard,
  modelAdminKeyboard,
  modelAdminText,
  resolverText,
  ttsEngineText,
  startText,
} from "../texts.js";

export async function handleCommand(env, msg, command) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const limit = Number(env.DAILY_LIMIT || 3);

  if (command === "/start") {
    return sendMessage(env, chatId, startText(limit), { reply_markup: menuKeyboard() });
  }

  if (command === "/account") {
    const quota = await readQuota(env, userId, limit);
    return sendMessage(
      env,
      chatId,
      accountText({
        userId,
        used: quota.used,
        limit,
        resetsIn: quota.resetsIn,
        unlimited: Boolean(quota.unlimited),
      }),
      { reply_markup: menuKeyboard() },
    );
  }

  if (command === "/admin") {
    return sendMessage(env, chatId, adminText(), { reply_markup: adminKeyboard() });
  }

  if (command === "/model") {
    if (!isAdmin(env, userId)) {
      return sendMessage(env, chatId, "⛔ ဒီ command ကို Admin သာ အသုံးပြုနိုင်သည်။", {
        reply_markup: menuKeyboard(),
      });
    }

    const arg = (msg.text || "").trim().split(/\s+/)[1];
    if (arg) {
      const ok = await setGlobalModel(env, arg);
      const current = await getGlobalModel(env);
      const text = ok
        ? `✅ မော်ဒယ် ပြောင်းပြီး — <b>${escapeHtml(arg)}</b>`
        : `❌ မသိသော မော်ဒယ် — <code>${escapeHtml(arg)}</code>`;
      return sendMessage(env, chatId, text, { reply_markup: modelAdminKeyboard(current) });
    }

    const current = await getGlobalModel(env);
    return sendMessage(env, chatId, modelAdminText(current), {
      reply_markup: modelAdminKeyboard(current),
    });
  }

  if (command === "/setresolver") {
    if (!isAdmin(env, userId)) {
      return sendMessage(env, chatId, "⛔ ဒီ command ကို Admin သာ အသုံးပြုနိုင်သည်။", {
        reply_markup: menuKeyboard(),
      });
    }

    const parts = (msg.text || "").trim().split(/\s+/).slice(1);
    if (parts[0] === "clear") {
      await setResolver(env, { cobaltUrl: "", cobaltKey: "", pipedUrl: "" });
      return sendMessage(env, chatId, "✅ Resolver ရှင်းပြီးပါပြီ။", { reply_markup: menuKeyboard() });
    }
    if (parts[0] === "piped" && parts[1]) {
      await setResolver(env, { pipedUrl: parts[1] });
      return sendMessage(env, chatId, "✅ Piped URL သတ်မှတ်ပြီးပါပြီ။", {
        reply_markup: menuKeyboard(),
      });
    }
    if (parts[0]) {
      await setResolver(env, { cobaltUrl: parts[0], cobaltKey: parts[1] || "" });
      return sendMessage(env, chatId, "✅ Cobalt resolver သတ်မှတ်ပြီးပါပြီ။", {
        reply_markup: menuKeyboard(),
      });
    }

    const resolver = await getResolver(env);
    return sendMessage(env, chatId, resolverText(resolver), { reply_markup: menuKeyboard() });
  }

  if (command === "/settts") {
    if (!isAdmin(env, userId)) {
      return sendMessage(env, chatId, "⛔ ဒီ command ကို Admin သာ အသုံးပြုနိုင်သည်။", {
        reply_markup: menuKeyboard(),
      });
    }

    const parts = (msg.text || "").trim().split(/\s+/).slice(1);
    if (parts[0] === "clear") {
      await setTtsEngine(env, { url: "" });
      return sendMessage(env, chatId, "✅ TTS engine ရှင်းပြီးပါပြီ။", { reply_markup: menuKeyboard() });
    }
    if (parts[0]) {
      const engine = {
        url: parts[0],
        voice: parts[1] || "my-MM-NilarNeural",
        rate: parts[2] || "+0%",
      };
      await setTtsEngine(env, engine);

      const probe = await probeEngine(engine);
      const text = probe.ok
        ? `✅ TTS engine သတ်မှတ်ပြီး — backend ချိတ်ဆက်မှု OK\n<code>${escapeHtml(engine.url)}</code> (${probe.detail})`
        : `⚠️ TTS engine သတ်မှတ်ပြီး ဒါပေမယ့် backend မရပါ\n<code>${escapeHtml(engine.url)}</code>\n${escapeHtml(probe.detail)}`;

      return sendMessage(env, chatId, text, { reply_markup: menuKeyboard() });
    }

    const engine = await getTtsEngine(env);
    return sendMessage(env, chatId, ttsEngineText(engine), { reply_markup: menuKeyboard() });
  }

  if (command === "/help") {
    return sendMessage(env, chatId, helpText(limit), { reply_markup: menuKeyboard() });
  }

  return sendMessage(env, chatId, "မသိသော command ဖြစ်သည်။ /help ကို ကြည့်ပါ။", {
    reply_markup: menuKeyboard(),
  });
}

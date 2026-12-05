import { sendMessage } from "../lib/telegram.js";
import { readQuota } from "../lib/quota.js";
import {
  accountText,
  adminKeyboard,
  adminText,
  helpText,
  menuKeyboard,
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

  if (command === "/help") {
    return sendMessage(env, chatId, helpText(limit), { reply_markup: menuKeyboard() });
  }

  return sendMessage(env, chatId, "မသိသော command ဖြစ်သည်။ /help ကို ကြည့်ပါ။", {
    reply_markup: menuKeyboard(),
  });
}

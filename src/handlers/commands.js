import { sendMessage } from "../lib/telegram.js";
import { readQuota } from "../lib/quota.js";
import { getModel } from "../lib/user.js";
import {
  accountText,
  helpText,
  menuKeyboard,
  modelsKeyboard,
  modelsText,
  startText,
} from "../texts.js";

export async function handleCommand(env, msg, command) {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  const limit = Number(env.DAILY_LIMIT || 3);

  if (command === "/start") {
    return sendMessage(env, chatId, startText(limit), { reply_markup: menuKeyboard() });
  }

  if (command === "/models") {
    const model = await getModel(env, userId);
    return sendMessage(env, chatId, modelsText(model), { reply_markup: modelsKeyboard(model) });
  }

  if (command === "/account") {
    const [quota, model] = await Promise.all([readQuota(env, userId, limit), getModel(env, userId)]);
    return sendMessage(
      env,
      chatId,
      accountText({
        userId,
        used: quota.used,
        limit,
        model,
        resetsIn: quota.resetsIn,
        unlimited: Boolean(quota.unlimited),
      }),
      { reply_markup: menuKeyboard() },
    );
  }

  if (command === "/help") {
    return sendMessage(env, chatId, helpText(limit), { reply_markup: menuKeyboard() });
  }

  return sendMessage(env, chatId, "မသိသော command ဖြစ်သည်။ /help ကို ကြည့်ပါ။", {
    reply_markup: menuKeyboard(),
  });
}

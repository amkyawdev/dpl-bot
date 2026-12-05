import { answerCallback, editMessage } from "../lib/telegram.js";
import { readQuota } from "../lib/quota.js";
import {
  accountText,
  adminKeyboard,
  adminText,
  helpText,
  menuKeyboard,
  startText,
} from "../texts.js";

export async function handleCallback(env, cb) {
  const data = cb.data || "";
  const userId = cb.from?.id;
  const chatId = cb.message?.chat?.id;
  const messageId = cb.message?.message_id;
  const limit = Number(env.DAILY_LIMIT || 3);

  await answerCallback(env, cb.id);
  if (!chatId || !messageId) return;

  if (data === "menu:account") {
    const quota = await readQuota(env, userId, limit);
    await editMessage(
      env,
      chatId,
      messageId,
      accountText({
        userId,
        used: quota.used,
        limit,
        resetsIn: quota.resetsIn,
        unlimited: Boolean(quota.unlimited),
      }),
      { reply_markup: menuKeyboard() },
    );
    return;
  }

  if (data === "menu:help") {
    await editMessage(env, chatId, messageId, helpText(limit), { reply_markup: menuKeyboard() });
    return;
  }

  if (data === "menu:admin") {
    await editMessage(env, chatId, messageId, adminText(), { reply_markup: adminKeyboard() });
    return;
  }

  if (data === "menu:start") {
    await editMessage(env, chatId, messageId, startText(limit), { reply_markup: menuKeyboard() });
  }
}

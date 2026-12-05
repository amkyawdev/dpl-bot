import { modelLabel } from "../config.js";
import { answerCallback, editMessage } from "../lib/telegram.js";
import { readQuota } from "../lib/quota.js";
import { getModel, setModel } from "../lib/user.js";
import {
  accountText,
  helpText,
  menuKeyboard,
  modelsKeyboard,
  modelsText,
  startText,
} from "../texts.js";

export async function handleCallback(env, cb) {
  const data = cb.data || "";
  const userId = cb.from?.id;
  const chatId = cb.message?.chat?.id;
  const messageId = cb.message?.message_id;
  const limit = Number(env.DAILY_LIMIT || 3);

  if (data.startsWith("model:")) {
    const id = data.slice("model:".length);
    const ok = await setModel(env, userId, id);
    await answerCallback(env, cb.id, ok ? `✅ ${modelLabel(id)}` : "မသိသော မော်ဒယ်");
    if (ok && chatId && messageId) {
      await editMessage(env, chatId, messageId, modelsText(id), {
        reply_markup: modelsKeyboard(id),
      });
    }
    return;
  }

  await answerCallback(env, cb.id);
  if (!chatId || !messageId) return;

  if (data === "menu:models") {
    const model = await getModel(env, userId);
    await editMessage(env, chatId, messageId, modelsText(model), {
      reply_markup: modelsKeyboard(model),
    });
    return;
  }

  if (data === "menu:account") {
    const [quota, model] = await Promise.all([readQuota(env, userId, limit), getModel(env, userId)]);
    await editMessage(
      env,
      chatId,
      messageId,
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
    return;
  }

  if (data === "menu:help") {
    await editMessage(env, chatId, messageId, helpText(limit), { reply_markup: menuKeyboard() });
    return;
  }

  if (data === "menu:start") {
    await editMessage(env, chatId, messageId, startText(limit), { reply_markup: menuKeyboard() });
  }
}

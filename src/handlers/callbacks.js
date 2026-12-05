import { answerCallback, editMessage } from "../lib/telegram.js";
import { isAdmin, readQuota } from "../lib/quota.js";
import { getGlobalModel, getModels, setGlobalModel } from "../lib/settings.js";
import {
  accountText,
  adminKeyboard,
  adminText,
  helpText,
  menuKeyboard,
  modelAdminKeyboard,
  modelAdminText,
  startText,
} from "../texts.js";

export async function handleCallback(env, cb) {
  const data = cb.data || "";
  const userId = cb.from?.id;
  const chatId = cb.message?.chat?.id;
  const messageId = cb.message?.message_id;
  const limit = Number(env.DAILY_LIMIT || 3);

  if (data.startsWith("model:")) {
    if (!isAdmin(env, userId)) {
      await answerCallback(env, cb.id, "⛔ Admin သာ ပြောင်းနိုင်သည်");
      return;
    }
    const id = data.slice("model:".length);
    const ok = await setGlobalModel(env, id);
    await answerCallback(env, cb.id, ok ? `✅ ${id}` : "မသိသော မော်ဒယ်");
    if (ok && chatId && messageId) {
      const models = await getModels(env);
      await editMessage(env, chatId, messageId, modelAdminText(id, models), {
        reply_markup: modelAdminKeyboard(id, models),
      });
    }
    return;
  }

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

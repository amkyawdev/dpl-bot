const API = "https://api.telegram.org";

export async function tg(env, method, payload = {}) {
  const res = await fetch(`${API}/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) {
    const err = new Error(`telegram ${method}: ${data.description || res.status}`);
    err.description = data.description || "";
    err.status = res.status;
    throw err;
  }
  return data.result;
}

export function sendMessage(env, chatId, text, extra = {}) {
  return tg(env, "sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...extra,
  });
}

export async function editMessage(env, chatId, messageId, text, extra = {}) {
  try {
    return await tg(env, "editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text,
      parse_mode: "HTML",
      link_preview_options: { is_disabled: true },
      ...extra,
    });
  } catch (err) {
    // Editing is cosmetic: "not modified" and flood control must never break a job.
    if (!/not modified|too many requests/i.test(err.description)) throw err;
    return null;
  }
}

export async function answerCallback(env, id, text = "") {
  try {
    await tg(env, "answerCallbackQuery", { callback_query_id: id, text });
  } catch {
    /* the client-side spinner expires on its own */
  }
}

export function splitForTelegram(text, size = 4000) {
  if (text.length <= size) return [text];
  const out = [];
  let rest = text;
  while (rest.length > size) {
    let cut = rest.lastIndexOf("\n", size);
    if (cut < size * 0.5) cut = rest.lastIndexOf(" ", size);
    if (cut < size * 0.5) cut = size;
    // Never cut inside an HTML entity such as &amp; — Telegram rejects the chunk.
    const amp = rest.lastIndexOf("&", cut);
    if (amp !== -1 && cut - amp < 8 && !rest.slice(amp, cut).includes(";")) cut = amp;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\n+/, "");
  }
  if (rest) out.push(rest);
  return out;
}

async function postMultipart(env, method, form) {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    body: form,
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) {
    const err = new Error(`telegram ${method}: ${data.description || res.status}`);
    err.description = data.description || "";
    throw err;
  }
  return data.result;
}

export function sendMediaFile(env, chatId, { bytes, contentType, filename, kind, caption, title, performer }) {
  const method = kind === "video" ? "sendVideo" : "sendAudio";
  const form = new FormData();
  form.set("chat_id", String(chatId));
  if (caption) {
    form.set("caption", caption);
    form.set("parse_mode", "HTML");
  }
  if (kind === "video") {
    form.set("supports_streaming", "true");
  } else {
    form.set("title", title || filename.replace(/\.[a-z0-9]{2,5}$/i, ""));
    if (performer) form.set("performer", performer);
  }
  form.set(kind, new Blob([bytes], { type: contentType }), filename);
  return postMultipart(env, method, form);
}

export function sendDocumentFile(env, chatId, { bytes, filename, caption, contentType = "application/x-subrip" }) {
  const form = new FormData();
  form.set("chat_id", String(chatId));
  if (caption) {
    form.set("caption", caption);
    form.set("parse_mode", "HTML");
  }
  form.set("document", new Blob([bytes], { type: contentType }), filename);
  return postMultipart(env, "sendDocument", form);
}

export function sendVoiceFile(env, chatId, { bytes, contentType, caption, duration }) {
  const form = new FormData();
  form.set("chat_id", String(chatId));
  if (caption) {
    form.set("caption", caption);
    form.set("parse_mode", "HTML");
  }
  if (duration) form.set("duration", String(Math.round(duration)));
  form.set("voice", new Blob([bytes], { type: contentType || "audio/mpeg" }), "recap.mp3");
  return postMultipart(env, "sendVoice", form);
}

export async function sendLong(env, chatId, text, extra = {}) {
  let last = null;
  for (const chunk of splitForTelegram(text, 4000)) {
    last = await sendMessage(env, chatId, chunk, extra);
  }
  return last;
}

export async function getTelegramFile(env, fileId) {
  const info = await tg(env, "getFile", { file_id: fileId });
  if (!info?.file_path) throw new Error("telegram file_path missing");
  const res = await fetch(`https://api.telegram.org/file/bot${env.TELEGRAM_BOT_TOKEN}/${info.file_path}`);
  if (!res.ok) throw new Error(`telegram file download ${res.status}`);
  return {
    bytes: await res.arrayBuffer(),
    contentType: res.headers.get("content-type") || "application/octet-stream",
  };
}

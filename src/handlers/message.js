import { escapeHtml, formatDuration, safeBase, safeFilename } from "../lib/text.js";
import { toUserMessage } from "../lib/errors.js";
import { getTelegramFile, sendDocumentFile, sendMediaFile, sendMessage, sendVoiceFile, splitForTelegram } from "../lib/telegram.js";
import { acquireLock, releaseLock } from "../lib/user.js";
import { isAdmin } from "../lib/quota.js";
import { getGlobalModel, getResolver } from "../lib/settings.js";
import { buildSrt, srtFileName } from "../lib/srt.js";
import { refundQuota, reserveQuota } from "../lib/quota.js";
import { extractUrl, parseTarget } from "../lib/urls.js";
import { Progress } from "../lib/progress.js";
import { busyText, limitText, menuKeyboard, recapFooter, youtubeUnsupportedText } from "../texts.js";
import { downloadMedia, isVideo, resolveMedia } from "../services/media.js";
import { transcribe } from "../services/transcribe.js";
import { buildRecap } from "../services/recap.js";
import { pickTtsProvider, synthesize } from "../services/tts.js";

export async function handleMessage(env, msg) {
  const chatId = msg.chat.id;
  const userId = msg.from?.id;
  if (!userId) return;

  const attachment = msg.document || msg.video || msg.audio || msg.voice;
  if (!msg.text && attachment) {
    if (!(await acquireLock(env, userId))) {
      await sendMessage(env, chatId, busyText());
      return;
    }
    try {
      await runFileJob(env, msg, attachment, userId);
    } finally {
      await releaseLock(env, userId);
    }
    return;
  }

  if (!msg.text) return;

  const url = extractUrl(msg.text);
  if (!url) {
    const text = msg.text.trim();
    if (text.length >= 80) {
      if (!(await acquireLock(env, userId))) {
        await sendMessage(env, chatId, busyText());
        return;
      }
      try {
        await runTextJob(env, msg, text, userId);
      } finally {
        await releaseLock(env, userId);
      }
      return;
    }
    await sendMessage(env, chatId, "🔗 TikTok/YouTube လင့်ခ် ပို့ပါ။\n📝 သို့မဟုတ် ဗီဒီယိုထဲက စကားပြော စာသား (၈၀ လုံးအထက်) ပို့ပါ။");
    return;
  }

  const target = parseTarget(url);
  if (!target) {
    await sendMessage(env, chatId, "❌ ဒီလင့်ခ်ကို မထောက်ပံ့ပါ။ TikTok နှင့် YouTube သာ ရပါသည်။");
    return;
  }

  const resolver = await getResolver(env);
  if (target.platform === "youtube" && !resolver.cobaltUrl && !resolver.pipedUrl) {
    await sendMessage(env, chatId, youtubeUnsupportedText(), { reply_markup: menuKeyboard() });
    return;
  }

  if (!(await acquireLock(env, userId))) {
    await sendMessage(env, chatId, busyText());
    return;
  }

  try {
    await runJob(env, msg, target, userId);
  } finally {
    await releaseLock(env, userId);
  }
}

async function runJob(env, msg, target, userId) {
  const chatId = msg.chat.id;
  const limit = Number(env.DAILY_LIMIT || 3);

  const reserved = await reserveQuota(env, userId, limit);
  if (!reserved.allowed) {
    await sendMessage(env, chatId, limitText(limit, reserved.resetsIn), { reply_markup: menuKeyboard() });
    return;
  }

  const model = await getGlobalModel(env);
  let status;
  try {
    status = await sendMessage(env, chatId, "🔗 I got your link.");
  } catch (err) {
    await refundQuota(env, userId);
    throw err;
  }
  const progress = new Progress(env, chatId, status.message_id);
  progress.start();

  try {
    progress.setPhase("link");
    const media = await resolveMedia(env, target);
    progress.setTitle(media.title);

    progress.setPhase("study");
    const file = await downloadMedia(env, media.url);
    const stt = await transcribe(env, file.bytes, file.contentType);

    progress.setPhase("recap");
    const recapPromise = buildRecap(env, {
      transcript: stt.text,
      title: media.title,
      durationSec: media.durationSec ?? stt.durationSec,
      model,
    });
    const filePromise = maybeSendFile(env, chatId, {
      bytes: file.bytes,
      contentType: file.contentType,
      title: media.title,
      platform: target.platform,
    });

    const recap = await recapPromise;
    const fileOutcome = await filePromise;

    const durationSec = media.durationSec ?? stt.durationSec;
    const base = safeBase(media.title);

    progress.setPhase("srt");
    const srt = buildSrt(recap, durationSec);

    progress.setPhase("tts");
    const voice = await maybeSynthesizeVoice(env, recap);

    progress.setPhase("mp3");
    const footer = recapFooter({
      model,
      platform: target.platform,
      duration: durationSec ? formatDuration(durationSec) : null,
      remaining: reserved.remaining,
      limit,
    });
    const note = fileOutcome?.note ? `\n\n${fileOutcome.note}` : "";
    const chunks = splitForTelegram(`${escapeHtml(recap)}${footer}${note}`, 4000);
    for (const chunk of chunks) {
      await sendMessage(env, chatId, chunk);
    }

    if (srt) {
      try {
        await sendDocumentFile(env, chatId, {
          bytes: new TextEncoder().encode(srt),
          filename: srtFileName(media.title),
          caption: "📄 Recap subtitles",
        });
      } catch (err) {
        console.error("send srt failed:", err?.description || err?.message);
      }
    }

    if (voice?.bytes) {
      const caption = `🔊 ${voice.voiceLabel} • မြန်မာ Recap`;
      const asVoice = String(env.TTS_AS || "audio").toLowerCase() === "voice";
      try {
        if (asVoice) {
          await sendVoiceFile(env, chatId, {
            bytes: voice.bytes,
            contentType: voice.contentType,
            caption,
          });
        } else {
          await sendMediaFile(env, chatId, {
            bytes: voice.bytes,
            contentType: voice.contentType,
            filename: `${base} tts.mp3`,
            kind: "audio",
            title: `${base} tts`,
            performer: voice.voiceLabel,
            caption,
          });
        }
      } catch (err) {
        console.error("send voice failed:", err?.description || err?.message);
        await sendMessage(env, chatId, "⚠️ အသံ ပို့၍ မရပါ။ Recap ကို ဆက်ဖတ်နိုင်ပါသည်။");
      }
    } else if (voice?.note) {
      await sendMessage(env, chatId, voice.note);
    }

    progress.setPhase("mp3");
    await progress.stop("✅ Finished processing.");

    console.log("job done", JSON.stringify({ user: userId, model, via: media.via }));
  } catch (err) {
    console.error("job failed", err?.code || err?.name || "error", err?.message || String(err));
    await refundQuota(env, userId);

    const admin = isAdmin(env, userId);
    const friendly = admin && (err?.code === "TIKTOK_LIMIT" || err?.code === "YOUTUBE_RESOLVER")
      ? "⏳ ဒီလင့်ခ်ကို ခေတ္တ မရနိုင်ပါ။ ခဏနေမှ ပြန်ကြိုးစားပါ (Admin)။"
      : `❌ ${escapeHtml(toUserMessage(err))}`;

    await progress.stop(friendly);
  }
}



async function runFileJob(env, msg, attachment, userId) {
  const chatId = msg.chat.id;
  const limit = Number(env.DAILY_LIMIT || 3);

  const reserved = await reserveQuota(env, userId, limit);
  if (!reserved.allowed) {
    await sendMessage(env, chatId, limitText(limit, reserved.resetsIn), { reply_markup: menuKeyboard() });
    return;
  }

  const model = await getGlobalModel(env);
  let status;
  try {
    status = await sendMessage(env, chatId, "📥 I got your file.");
  } catch (err) {
    await refundQuota(env, userId);
    throw err;
  }

  const progress = new Progress(env, chatId, status.message_id);
  progress.start();

  try {
    progress.setPhase("study");
    const file = await getTelegramFile(env, attachment.file_id);

    progress.setPhase("recap");
    const stt = await transcribe(env, file.bytes, file.contentType);

    const recap = await buildRecap(env, {
      transcript: stt.text,
      title: attachment.file_name || null,
      durationSec: stt.durationSec,
      model,
    });

    progress.setPhase("srt");
    const srt = buildSrt(recap, stt.durationSec);

    progress.setPhase("tts");
    const voice = await maybeSynthesizeVoice(env, recap);

    progress.setPhase("mp3");
    const footer = recapFooter({
      model,
      platform: "text",
      duration: stt.durationSec ? formatDuration(stt.durationSec) : null,
      remaining: reserved.remaining,
      limit,
    });
    for (const chunk of splitForTelegram(`${escapeHtml(recap)}${footer}`, 4000)) {
      await sendMessage(env, chatId, chunk);
    }

    const base = safeBase(attachment.file_name, "recap");
    if (srt) {
      try {
        await sendDocumentFile(env, chatId, {
          bytes: new TextEncoder().encode(srt),
          filename: `${base} recap.srt`,
          caption: "📄 Recap subtitles",
        });
      } catch (err) {
        console.error("send srt failed:", err?.description || err?.message);
      }
    }

    if (voice?.bytes) {
      await sendMediaFile(env, chatId, {
        bytes: voice.bytes,
        contentType: voice.contentType,
        filename: `${base} tts.mp3`,
        kind: "audio",
        title: `${base} tts`,
        performer: voice.voiceLabel,
        caption: `🔊 ${voice.voiceLabel} • မြန်မာ Recap`,
      });
    } else if (voice?.note) {
      await sendMessage(env, chatId, voice.note);
    }

    await progress.stop("✅ Finished processing.");
  } catch (err) {
    console.error("file job failed", err?.code || err?.name || "error", err?.message || String(err));
    await refundQuota(env, userId);
    await progress.stop(`❌ ${escapeHtml(toUserMessage(err))}`);
  }
}

async function runTextJob(env, msg, text, userId) {
  const chatId = msg.chat.id;
  const limit = Number(env.DAILY_LIMIT || 3);

  const reserved = await reserveQuota(env, userId, limit);
  if (!reserved.allowed) {
    await sendMessage(env, chatId, limitText(limit, reserved.resetsIn), { reply_markup: menuKeyboard() });
    return;
  }

  const model = await getGlobalModel(env);
  let status;
  try {
    status = await sendMessage(env, chatId, "📝 I got your text.");
  } catch (err) {
    await refundQuota(env, userId);
    throw err;
  }

  const progress = new Progress(env, chatId, status.message_id);
  progress.start();

  try {
    progress.setPhase("recap");
    const recap = await buildRecap(env, { transcript: text, title: null, durationSec: null, model });

    progress.setPhase("srt");
    const srt = buildSrt(recap, null);

    progress.setPhase("tts");
    const voice = await maybeSynthesizeVoice(env, recap);

    progress.setPhase("mp3");
    const footer = recapFooter({ model, platform: "text", duration: null, remaining: reserved.remaining, limit });
    for (const chunk of splitForTelegram(`${escapeHtml(recap)}${footer}`, 4000)) {
      await sendMessage(env, chatId, chunk);
    }

    if (srt) {
      try {
        await sendDocumentFile(env, chatId, {
          bytes: new TextEncoder().encode(srt),
          filename: "recap.srt",
          caption: "📄 Recap subtitles",
        });
      } catch (err) {
        console.error("send srt failed:", err?.description || err?.message);
      }
    }

    if (voice?.bytes) {
      await sendMediaFile(env, chatId, {
        bytes: voice.bytes,
        contentType: voice.contentType,
        filename: "recap tts.mp3",
        kind: "audio",
        title: "recap tts",
        performer: voice.voiceLabel,
        caption: `🔊 ${voice.voiceLabel} • မြန်မာ Recap`,
      });
    } else if (voice?.note) {
      await sendMessage(env, chatId, voice.note);
    }

    await progress.stop("✅ Finished processing.");
  } catch (err) {
    console.error("text job failed", err?.code || err?.name || "error", err?.message || String(err));
    await refundQuota(env, userId);
    await progress.stop(`❌ ${escapeHtml(toUserMessage(err))}`);
  }
}

async function maybeSynthesizeVoice(env, recap) {
  if (String(env.TTS_ENABLED ?? "true").toLowerCase() === "false") return null;
  if (pickTtsProvider(env) === "none") return null;

  try {
    return await synthesize(env, recap);
  } catch (err) {
    console.error("tts failed:", err?.message || err);
    return { note: "⚠️ အသံ ထုတ်လုပ်၍ မရပါ။ Recap ကို ဆက်ဖတ်နိုင်ပါသည်။" };
  }
}

async function maybeSendFile(env, chatId, { bytes, contentType, title, platform }) {
  if (String(env.SEND_MEDIA ?? "true").toLowerCase() === "false") return null;

  const sizeMb = bytes.byteLength / (1024 * 1024);
  const maxMb = Number(env.MAX_UPLOAD_MB || 35);
  if (sizeMb > maxMb) {
    return { note: `⚠️ ဖိုင် ${sizeMb.toFixed(1)} MB ဖြစ်၍ Telegram သို့ မပို့နိုင်ပါ (${maxMb} MB အထိ)။` };
  }

  const kind = isVideo({ contentType, url: "" }) ? "video" : "audio";
  const filename = safeFilename(title || platform, kind, contentType);
  const caption = kind === "video"
    ? "📥 TikTok ဗီဒီယို (no watermark)"
    : platform === "youtube" ? "📥 YouTube အသံဖိုင်" : "📥 အသံဖိုင်";

  try {
    await sendMediaFile(env, chatId, { bytes, contentType, filename, kind, caption });
    return { sent: true };
  } catch (err) {
    console.error("send media failed:", err?.description || err?.message);
    return { note: "⚠️ ဖိုင် ပို့၍ မရပါ။ Recap ကို ဆက်ဖတ်နိုင်ပါသည်။" };
  }
}

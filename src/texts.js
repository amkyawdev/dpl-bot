import { ADMIN_URL, MODELS, modelLabel } from "./config.js";

const pad = (n) => String(n).padStart(2, "0");

export function formatResetClock(resetsInSeconds, now = new Date()) {
  const at = new Date(now.getTime() + resetsInSeconds * 1000);
  const myanmar = new Date(at.getTime() + 6.5 * 3600 * 1000);
  return `${pad(myanmar.getUTCHours())}:${pad(myanmar.getUTCMinutes())}`;
}

export function startText(limit) {
  return [
    "<b>🎬 TikTok / YouTube DL + မြန်မာ Recap Bot</b>",
    "",
    "TikTok သို့မဟုတ် YouTube လင့်ခ် ပို့ပါ —",
    "📝 မြန်မာဘာသာ Recap ရေးပေးမည်",
    "📄 <b>recap.srt</b> စာတန်းထိုး ဖိုင် ထုတ်ပေးမည်",
    "🎵 <b>tts.mp3</b> မြန်မာအသံ ဖိုင် ထုတ်ပေးမည်",
    "",
    "<b>ဘယ်လိုသုံးမလဲ</b>",
    "1️⃣ ဗီဒီယို လင့်ခ် ကူးယူပါ",
    "2️⃣ ဒီ chat ထဲ ပို့ပါ",
    "3️⃣ စောင့်ပါ — Recap ရပါမည်",
    "",
    "<b>အခြားနည်း</b>",
    "🎥 ဗီဒီယို/အသံ ဖိုင် တိုက်ရိုက် ပို့လည် ရသည်",
    "📝 စကားပြော စာသား (၈၀ လုံးအထက်) ပို့လည် ရသည်",
    "",
    "<b>နမူနာ လင့်ခ်များ</b>",
    "• TikTok — https://www.tiktok.com/@tiktok/video/7106594312292453675",
    "• YouTube — https://youtu.be/FzXXS31Sz6Q",
    "",
    `<b>ကန့်သတ်ချက်</b> — တစ်နေ့ ${limit} ကြိမ် (မြန်မာစံတော်ချိန် သန်းခေါင်တွင် ပြန်ပြည့်)`,
    "",
    "အကူအညီ လိုပါက <b>Admin ဆက်သွယ်ရန်</b> ခလုတ်ကို နှိပ်ပါ။",
  ].join("\n");
}

export function accountText({ userId, used, limit, resetsIn, unlimited = false }) {
  const quotaLines = unlimited
    ? ["<b>ယနေ့ အသုံးပြုမှု</b> — ♾️ အကန့်အသတ်မရှိ (Admin)"]
    : [
        `<b>ယနေ့ အသုံးပြုမှု</b> — ${used} / ${limit}`,
        `ကျန်ရှိ — <b>${Math.max(0, limit - used)}</b> ကြိမ်`,
        `ပြန်ပြည့်မည့်အချိန် — ${formatResetClock(resetsIn)} (မြန်မာစံတော်ချိန်)`,
      ];

  return [
    "<b>👤 အကောင့်</b>",
    "",
    `User ID — <code>${userId}</code>`,
    "",
    ...quotaLines,
  ].join("\n");
}

export function helpText(limit) {
  return [
    "<b>❓ အကူအညီ</b>",
    "",
    "<b>ထောက်ပံ့သော လင့်ခ်များ</b>",
    "• TikTok — tiktok.com, vm.tiktok.com",
    "• YouTube — youtube.com/watch, youtu.be, /shorts",
    "",
    "<b>နမူနာ</b>",
    "• https://www.tiktok.com/@tiktok/video/7106594312292453675",
    "• https://youtu.be/FzXXS31Sz6Q",
    "",
    "<b>ဘာတွေ ရမလဲ</b>",
    "📝 Recap — မြန်မာ narration စာသား",
    "📄 .srt — Recap စာတန်းထိုး ဖိုင်",
    "🎵 .mp3 — မြန်မာအသံ (auto ထွက်သည်)",
    "",
    "<b>ကန့်သတ်ချက်</b>",
    `• တစ်နေ့ ${limit} ကြိမ်`,
    "• ဗီဒီယို အသံ ၂၅ MB အောက် (မိနစ် ၂၀ ခန့်) သာ",
    "• အသံမပါသော ဗီဒီယို Recap မရပါ",
    "",
    "<b>Command များ</b>",
    "/start — ပင်မ menu",
    "/account — ယနေ့ အသုံးပြုမှု",
    "/admin — Admin ဆက်သွယ်ရန်",
    "/help — ဤစာမျက်နှာ",
    "",
    "<b>အဆင်မပြေလျှင်</b>",
    "• လင့်ခ် မှန်ကန်ကြောင်း စစ်ပါ",
    "• ခဏနေပြီး ပြန်ကြိုးစားပါ",
    "• Admin ကို ဆက်သွယ်ပါ",
  ].join("\n");
}

export function limitText(limit, resetsIn) {
  return [
    "<b>⛔ ယနေ့ အကြိမ်ရေ ကုန်ပါပြီ</b>",
    "",
    `တစ်နေ့ ${limit} ကြိမ် သတ်မှတ်ထားသည်။`,
    `ပြန်ပြည့်မည့်အချိန် — <b>${formatResetClock(resetsIn)}</b> (မြန်မာစံတော်ချိန်)`,
  ].join("\n");
}

export function busyText() {
  return "⏳ ယခု ဗီဒီယိုတစ်ခု လုပ်ဆောင်နေဆဲ ဖြစ်သည်။ ပြီးဆုံးသည်အထိ စောင့်ပါ။";
}

export function recapFooter({ model, platform, duration, remaining, limit }) {
  const left = Number.isFinite(remaining) ? `${remaining} / ${limit}` : "♾️ အကန့်အသတ်မရှိ";
  return [
    "",
    "──────────────────",
    `🤖 ${modelLabel(model)} • ${platform === "youtube" ? "YouTube" : platform === "text" ? "Text" : "TikTok"}${duration ? ` • ${duration}` : ""}`,
    `📊 ယနေ့ ကျန်ရှိ — ${left}`,
  ].join("\n");
}

export function adminText() {
  return [
    "<b>💬 Admin ဆက်သွယ်ရန်</b>",
    "",
    "ပြဿနာ၊ အကြံပြုချက် သို့မဟုတ် အကြိမ်ရေ တိုးလိုပါက အောက်က ခလုတ်ဖြင့် ဆက်သွယ်ပါ။",
    "",
    "<i>ပြန်ကြားချိန် — မြန်မာစံတော်ချိန် နေ့ခင်း</i>",
  ].join("\n");
}

export function adminKeyboard() {
  return { inline_keyboard: [[{ text: "💬 Admin ထံ ပို့စာ", url: ADMIN_URL }]] };
}

export function menuKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "👤 အကောင့်", callback_data: "menu:account" },
        { text: "❓ အကူအညီ", callback_data: "menu:help" },
      ],
      [{ text: "💬 Admin ဆက်သွယ်ရန်", url: ADMIN_URL }],
    ],
  };
}

export function modelAdminText(current, models = MODELS) {
  const currentLabel = models.find((m) => m.id === current)?.label || modelLabel(current);
  return [
    "<b>🤖 မော်ဒယ် (Admin)</b>",
    "",
    `လက်ရှိ — <b>${currentLabel}</b>`,
    `စာရင်း — ${models.length} ခု`,
    "",
    "ခလုတ်တစ်ခု နှိပ်ပြီး ပြောင်းနိုင်သည်။",
    "",
    "<b>စာရင်း ပြင်ရန်</b>",
    "<code>/model add gpt-5.2</code>",
    "<code>/model remove gpt-5.2</code>",
    "<code>/model reset</code>",
  ].join("\n");
}

export function modelAdminKeyboard(current, models = MODELS) {
  const rows = [];
  for (let i = 0; i < models.length; i += 2) {
    rows.push(
      models.slice(i, i + 2).map((m) => ({
        text: `${m.id === current ? "✅ " : ""}${m.label || m.id}`,
        callback_data: `model:${m.id}`,
      })),
    );
  }
  rows.push([{ text: "⬅️ ပင်မ Menu", callback_data: "menu:start" }]);
  return { inline_keyboard: rows };
}

export function youtubeUnsupportedText() {
  return [
    "<b>⚠️ YouTube လင့်ခ် မရနိုင်သေးပါ</b>",
    "",
    "YouTube ဒေါင်းလုဒ်အတွက် download service (cobalt/Piped) လိုအပ်ပါသည်။",
    "TikTok လင့်ခ်များ အလုပ်လုပ်ပါသည်။",
    "",
    "အကူအညီ — Admin ကို ဆက်သွယ်ပါ။",
  ].join("\n");
}

export function resolverText(resolver) {
  const mask = (v) => (v ? `${String(v).slice(0, 6)}…` : "မရှိ");
  return [
    "<b>🔧 Download Resolver</b>",
    "",
    `Cobalt URL — <code>${resolver.cobaltUrl || "မရှိ"}</code>`,
    `Cobalt key — <code>${mask(resolver.cobaltKey)}</code>`,
    `Piped URL — <code>${resolver.pipedUrl || "မရှိ"}</code>`,
    "",
    "<b>သတ်မှတ်နည်း</b>",
    "<code>/setresolver https://cobalt.example.com KEY</code>",
    "<code>/setresolver piped https://pipedapi.example.com</code>",
    "<code>/setresolver clear</code>",
  ].join("\n");
}

export function ttsEngineText(engine) {
  return [
    "<b>🔊 TTS Engine (နီလာ)</b>",
    "",
    `URL — <code>${engine.url || "မရှိ"}</code>`,
    `Voice — <code>${engine.voice || "my-MM-NilarNeural"}</code>`,
    `Rate — <code>${engine.rate || "+0%"}</code>`,
    "",
    "<b>သတ်မှတ်နည်း</b>",
    "<code>/settts https://your-host</code>",
    "<code>/settts https://your-host my-MM-NilarNeural</code>",
    "<code>/settts clear</code>",
    "",
    "<i>Engine သည် POST /tts {text, voice, rate} လက်ခံပြီး audio/mpeg ပြန်ပေးရမည်။</i>",
  ].join("\n");
}

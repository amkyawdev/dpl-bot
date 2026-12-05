import { MODELS, modelLabel } from "./config.js";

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
    "📥 ဗီဒီယို/အသံ ဖိုင် ပြန်ပို့ပေးမည်",
    "📝 မြန်မာဘာသာ Recap ရေးပေးမည်",
    "🔊 မြန်မာသံ နီလာ အသံဖြင့် ဖတ်ပေးမည်",
    "",
    "<b>ဘယ်လိုသုံးမလဲ</b>",
    "1️⃣ ဗီဒီယို လင့်ခ် ကူးယူပါ",
    "2️⃣ ဒီ chat ထဲ ပို့ပါ",
    "3️⃣ စောင့်ပါ — ဖိုင်နှင့် Recap ရပါမည်",
    "",
    `<b>ကန့်သတ်ချက်</b> — တစ်နေ့ ${limit} ကြိမ် (မြန်မာစံတော်ချိန် သန်းခေါင်တွင် ပြန်ပြည့်)`,
    "",
    "အောက်က ခလုတ်များဖြင့် မော်ဒယ် ရွေးနိုင်သည်။",
  ].join("\n");
}

export function modelsText(current) {
  const lines = [
    "<b>🤖 မော်ဒယ် ရွေးချယ်မှု</b>",
    "",
    `လက်ရှိ — <b>${modelLabel(current)}</b>`,
    "",
    "ခလုတ်တစ်ခု နှိပ်ပြီး ပြောင်းနိုင်သည်။",
    "",
    "<i>အားလုံးသည် chatanywhere.tech အခမဲ့ Key အုပ်စုတွင် ပါဝင်သော မော်ဒယ်များ ဖြစ်သည်။</i>",
  ];
  return lines.join("\n");
}

export function modelsKeyboard(current) {
  const rows = [];
  for (let i = 0; i < MODELS.length; i += 2) {
    rows.push(
      MODELS.slice(i, i + 2).map((m) => ({
        text: `${m.id === current ? "✅ " : ""}${m.label}`,
        callback_data: `model:${m.id}`,
      })),
    );
  }
  rows.push([{ text: "⬅️ ပင်မ Menu", callback_data: "menu:start" }]);
  return { inline_keyboard: rows };
}

export function accountText({ userId, used, limit, model, resetsIn, unlimited = false }) {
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
    `မော်ဒယ် — <b>${modelLabel(model)}</b>`,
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
    "<b>ဘာတွေ ရမလဲ</b>",
    "📥 ဖိုင် — TikTok ဗီဒီယို (no watermark) / YouTube အသံဖိုင်",
    "📝 Recap — မြန်မာလို Hook + အဓိကအချက် + နိဂုံး",
    "🔊 အသံ — မြန်မာသံ နီလာ (auto ထွက်သည်)",
    "",
    "<b>ကန့်သတ်ချက်</b>",
    `• တစ်နေ့ ${limit} ကြိမ်`,
    "• ဗီဒီယို အသံ ၂၅ MB အောက် (မိနစ် ၂၀ ခန့်) သာ",
    "• ဖိုင် ၂၄ MB အောက်မှသာ Telegram သို့ ပြန်ပို့နိုင်သည်",
    "• အသံမပါသော ဗီဒီယို Recap မရပါ",
    "",
    "<b>Command များ</b>",
    "/start — ပင်မ menu",
    "/models — မော်ဒယ် ရွေးချယ်ရန်",
    "/account — ယနေ့ အသုံးပြုမှု",
    "/help — ဤစာမျက်နှာ",
    "",
    "<b>အဆင်မပြေလျှင်</b>",
    "• လင့်ခ် မှန်ကန်ကြောင်း စစ်ပါ",
    "• ခဏနေပြီး ပြန်ကြိုးစားပါ",
    "• YouTube ဗီဒီယိုများ ခဏခဏ မရနိုင်ပါက နောက်တစ်ကြိမ် ကြိုးစားပါ",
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
    `🤖 ${modelLabel(model)} • ${platform === "youtube" ? "YouTube" : "TikTok"}${duration ? ` • ${duration}` : ""}`,
    `📊 ယနေ့ ကျန်ရှိ — ${left}`,
  ].join("\n");
}

export function menuKeyboard() {
  return {
    inline_keyboard: [
      [
        { text: "🤖 မော်ဒယ်", callback_data: "menu:models" },
        { text: "👤 အကောင့်", callback_data: "menu:account" },
      ],
      [
        { text: "❓ အကူအညီ", callback_data: "menu:help" },
        { text: "🎬 အသုံးပြုနည်း", callback_data: "menu:start" },
      ],
    ],
  };
}

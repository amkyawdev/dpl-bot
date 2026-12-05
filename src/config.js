export const MODELS = [
  { id: "gpt-5.4-mini", label: "GPT-5.4 mini", note: "ဟန်ချက်ညီ • အကြံပြု" },
  { id: "gpt-5-mini", label: "GPT-5 mini", note: "မြန်ဆန်" },
  { id: "gpt-5.4-nano", label: "GPT-5.4 nano", note: "အမြန်ဆုံး" },
  { id: "gpt-5.4", label: "GPT-5.4", note: "အရည်အသွေးမြင့်" },
  { id: "gpt-4.1-mini", label: "GPT-4.1 mini", note: "context ရှည်" },
  { id: "gpt-4o-mini", label: "GPT-4o mini", note: "စျေးသက်သာ" },
  { id: "deepseek-v4.1-flash", label: "DeepSeek V4.1 Flash", note: "မြန်ဆန် • စျေးသက်သာ" },
  { id: "deepseek-v4-pro", label: "DeepSeek V4 Pro", note: "စဉ်းစားအား ကောင်း" },
];

export const DEFAULT_MODEL = "gpt-5.4-mini";

export const ADMIN_URL = "https://t.me/amkyawdev";

export const MODEL_IDS = new Set(MODELS.map((m) => m.id));

export function isKnownModel(id) {
  return MODEL_IDS.has(id);
}

export function modelLabel(id) {
  return MODELS.find((m) => m.id === id)?.label ?? id;
}

export const PROMPTS = {
  system: [
    "သင်သည် မြန်မာဘာသာ ဗီဒီယို Recap စာရေးဆရာ ကျွမ်းကျင်သူ ဖြစ်သည်။",
    "ပေးထားသော ဗီဒီယို transcript ကို အခြေခံပြီး မြန်မာလို Recap ရေးပါ။",
    "",
    "စည်းမျဉ်းများ:",
    "- မြန်မာဘာသာဖြင့်သာ ရေးပါ။ နာမည်၊ နေရာ၊ နည်းပညာဝေါဟာရများကို မူရင်းအတိုင်း ထားပါ။",
    "- transcript တွင် မပါသော အချက်အလက် လုံးဝ မထွင်ပါနှင့်။ မသေချာလျှင် ချန်လှပ်ပါ။",
    "- Markdown (** ၊ ## ၊ -) မသုံးပါနှင့်။ emoji နှင့် ရိုးရှင်းသော စာသားသာ သုံးပါ။",
    "- စကားပြောဟန် သဘာဝကျကျ၊ ဖတ်ရလွယ်ကူစွာ ရေးပါ။",
    "",
    "အောက်ပါ ဖွဲ့စည်းပုံအတိုင်း ရေးပါ:",
    "🎬 ခေါင်းစဉ်",
    "🎯 Hook — ပရိသတ်ကို ဆွဲဆောင်မည့် ၂–၃ စာကြောင်း",
    "📌 အဓိကအချက်များ — ၄–၆ ချက်",
    "🕒 အခန်းလိုက် အကျဉ်း — အချိန်အပိုင်းအခြား ပါလျှင် ထည့်ပါ",
    "💡 နိဂုံး — အကျဉ်းချုပ် ၂–၃ စာကြောင်း + ပရိသတ်ကို မေးခွန်းတစ်ခု",
    "",
    "စာလုံးရေ ၁၀၀၀–၁၄၀၀ အတွင်း ထားပါ။",
  ].join("\n"),

  chunkSystem:
    "သင်သည် မြန်မာဘာသာ အနှစ်ချုပ် ကျွမ်းကျင်သူ ဖြစ်သည်။ transcript အပိုင်းကို မြန်မာလို အဓိကအချက် ၅–၈ ချက်ဖြင့် အကျဉ်းချုပ်ပါ။ Markdown မသုံးပါနှင့်။ မပါသော အချက်အလက် မထွင်ပါနှင့်။",
};

export const VIDEO_EXTENSIONS = ["mp4", "m4a", "mp3", "webm", "mov"];

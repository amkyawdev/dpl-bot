import { PROMPTS } from "../config.js";
import { UserError } from "../lib/errors.js";
import { chunkText, cleanTranscript, formatDuration, truncate } from "../lib/text.js";

export async function buildRecap(env, { transcript, title, durationSec, model }) {
  const text = cleanTranscript(transcript);
  if (text.length < 40) {
    throw new UserError("ဗီဒီယိုထဲတွင် စကားပြော မတွေ့ရပါ။ အသံပါသော ဗီဒီယို ရွေးပါ။", "NO_SPEECH");
  }

  const maxChars = Number(env.MAX_TRANSCRIPT_CHARS || 24000);
  const maxChunks = Number(env.MAX_CHUNKS || 4);
  const chunks = chunkText(text, maxChars);
  let source = truncate(text, maxChars * maxChunks);

  if (chunks.length > 1) {
    const picked = chunks.slice(0, maxChunks);
    const summaries = [];
    for (const [index, chunk] of picked.entries()) {
      summaries.push(
        await chat(env, model, [
          { role: "system", content: PROMPTS.chunkSystem },
          { role: "user", content: `အပိုင်း ${index + 1}/${picked.length}\n\n${chunk}` },
        ], { maxTokens: 700 }),
      );
    }
    source = summaries.join("\n\n");
  }

  const userPrompt = [
    `ခေါင်းစဉ်: ${title || "မသိ"}`,
    `အရှည်: ${durationSec ? formatDuration(durationSec) : "မသိ"}`,
    "",
    "Transcript:",
    source,
  ].join("\n");

  return chat(env, model, [
    { role: "system", content: PROMPTS.system },
    { role: "user", content: userPrompt },
  ], { maxTokens: 2400 });
}

const REASONING_MODEL = /^(gpt-5|gpt-6|o\d)/i;

async function chat(env, model, messages, { maxTokens = 1600 } = {}) {
  const base = (env.CHATANYWHERE_BASE_URL || "https://api.chatanywhere.tech/v1").replace(/\/+$/, "");
  const payload = { model, messages };

  if (REASONING_MODEL.test(model)) {
    payload.max_completion_tokens = maxTokens;
  } else {
    payload.max_tokens = maxTokens;
    payload.temperature = 0.7;
  }

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env.CHATANYWHERE_API_KEY}`,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("chatanywhere chat error", res.status, detail.slice(0, 300));
    if (res.status === 401) throw new UserError("AI API Key မှားနေပါသည်။", "BAD_KEY");
    if (res.status === 403) {
      throw new UserError("AI API ခွင့်ပြုချက်/ငွေလက်ကျန် မလုံလောက်ပါ။", "FORBIDDEN");
    }
    if (res.status === 429) {
      throw new UserError("AI API အသုံးပြုမှု များလွန်းနေသည်။ ခဏနေမှ ပြန်ကြိုးစားပါ။", "RATE_LIMITED");
    }
    throw new UserError("AI Recap ရေးရာတွင် အမှားဖြစ်သွားသည်။ မော်ဒယ် ပြောင်းကြည့်ပါ။", "AI_ERROR");
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new UserError("AI မှ အဖြေ မရပါ။ မော်ဒယ် ပြောင်းကြည့်ပါ။", "EMPTY_AI");
  }
  return content;
}

import test from "node:test";
import assert from "node:assert/strict";
import { ADMIN_URL, DEFAULT_MODEL, MODELS, PROMPTS, isKnownModel, modelLabel } from "../src/config.js";
import { accountText, helpText, menuKeyboard, recapFooter, startText } from "../src/texts.js";

test("default model is part of the catalog", () => {
  assert.ok(isKnownModel(DEFAULT_MODEL));
  assert.equal(MODELS.filter((m) => m.id === DEFAULT_MODEL).length, 1);
});

test("model ids are unique and look like chatanywhere ids", () => {
  const ids = MODELS.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z0-9.\-]+$/);
});

test("unknown models are rejected", () => {
  assert.equal(isKnownModel("gpt-9-ultra"), false);
  assert.equal(modelLabel("gpt-9-ultra"), "gpt-9-ultra");
});

test("menu offers account, help and an admin link", () => {
  const buttons = menuKeyboard().inline_keyboard.flat();
  assert.ok(buttons.some((b) => b.callback_data === "menu:account"));
  assert.ok(buttons.some((b) => b.callback_data === "menu:help"));
  assert.equal(buttons.find((b) => b.url).url, ADMIN_URL);
  assert.ok(!buttons.some((b) => b.callback_data === "menu:models"));
});

test("start text points to the admin instead of model selection", () => {
  const text = startText(3);
  assert.match(text, /Admin ဆက်သွယ်ရန်/);
  assert.doesNotMatch(text, /မော်ဒယ်/);
});

test("help lists /admin and no /models", () => {
  const text = helpText(3);
  assert.match(text, /\/admin/);
  assert.doesNotMatch(text, /\/models/);
});

test("account text reports usage and reset clock", () => {
  const text = accountText({ userId: 1, used: 2, limit: 3, resetsIn: 3600 });
  assert.match(text, /2 \/ 3/);
  assert.match(text, /ကျန်ရှိ — <b>1<\/b>/);
});

test("account text shows unlimited for admins", () => {
  const text = accountText({ userId: 1, used: 0, limit: 3, resetsIn: 3600, unlimited: true });
  assert.match(text, /အကန့်အသတ်မရှိ/);
  assert.doesNotMatch(text, /0 \/ 3/);
});

test("recap footer shows infinity for admins", () => {
  const footer = recapFooter({ model: DEFAULT_MODEL, platform: "tiktok", duration: null, remaining: Infinity, limit: 3 });
  assert.match(footer, /♾️/);
});

test("recap footer carries model, platform and remaining quota", () => {
  const footer = recapFooter({ model: DEFAULT_MODEL, platform: "youtube", duration: "3:20", remaining: 1, limit: 3 });
  assert.match(footer, /GPT-5\.4 mini/);
  assert.match(footer, /YouTube/);
  assert.match(footer, /1 \/ 3/);
});

test("start and help show TikTok and YouTube examples", () => {
  const start = startText(3);
  assert.match(start, /tiktok\.com\/@tiktok\/video\//);
  assert.match(start, /youtu\.be\/FzXXS31Sz6Q/);

  const help = helpText(3);
  assert.match(help, /tiktok\.com\/@tiktok\/video\//);
  assert.match(help, /youtu\.be\/FzXXS31Sz6Q/);
});

test("admin model keyboard marks the current model", async () => {
  const { modelAdminKeyboard, modelAdminText, youtubeUnsupportedText } = await import("../src/texts.js");
  const buttons = modelAdminKeyboard(DEFAULT_MODEL).inline_keyboard.flat();
  assert.ok(buttons.some((b) => b.text.startsWith("✅")));
  assert.ok(buttons.some((b) => b.callback_data === "model:gpt-5-mini"));
  assert.ok(buttons.every((b) => b.callback_data.length <= 64));
  assert.match(modelAdminText(DEFAULT_MODEL), /Admin/);
  assert.match(youtubeUnsupportedText(), /YouTube/);
  assert.match(youtubeUnsupportedText(), /TikTok/);
});

test("recap prompt is a clean spoken-narration brief", () => {
  assert.match(PROMPTS.system, /ရုပ်ရှင် ဇာတ်ကြောင်းပြော/);
  assert.match(PROMPTS.system, /မြင်ကွင်း/);
  assert.match(PROMPTS.system, /နောက်တစ်ခန်းမှာတော့/);
  assert.doesNotMatch(PROMPTS.system, /🎬/);
  assert.doesNotMatch(PROMPTS.system, /\[/);
});

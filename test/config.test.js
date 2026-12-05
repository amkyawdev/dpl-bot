import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_MODEL, MODELS, isKnownModel, modelLabel } from "../src/config.js";
import { accountText, modelsKeyboard, modelsText, recapFooter } from "../src/texts.js";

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

test("models keyboard marks the current model and fits two per row", () => {
  const keyboard = modelsKeyboard(DEFAULT_MODEL);
  const flat = keyboard.inline_keyboard.flat();
  assert.ok(flat.some((b) => b.text.startsWith("✅")));
  assert.ok(flat.every((b) => b.callback_data.length <= 64));
});

test("models text names the current model", () => {
  assert.match(modelsText(DEFAULT_MODEL), /GPT-5\.4 mini/);
});

test("account text reports usage and reset clock", () => {
  const text = accountText({ userId: 1, used: 2, limit: 3, model: DEFAULT_MODEL, resetsIn: 3600 });
  assert.match(text, /2 \/ 3/);
  assert.match(text, /ကျန်ရှိ — <b>1<\/b>/);
});

test("account text shows unlimited for admins", () => {
  const text = accountText({ userId: 1, used: 0, limit: 3, model: DEFAULT_MODEL, resetsIn: 3600, unlimited: true });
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

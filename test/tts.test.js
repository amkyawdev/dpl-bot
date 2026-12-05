import test from "node:test";
import assert from "node:assert/strict";
import { buildSsml, escapeXml, pickTtsProvider, recapToSpeech } from "../src/services/tts.js";

test("recapToSpeech removes emoji, labels, bullets and markdown", () => {
  const input = [
    "🎬 ခေါင်းစဉ်: စက်ရုပ် ခေတ်",
    "🎯 Hook: ဒီဗီဒီယိုမှာ စက်ရုပ်တွေအကြောင်း ပြောမယ်။",
    "📌 အဓိကအချက်များ:",
    "• ပထမ အချက်",
    "1. ဒုတိယ အချက်",
    "**အရေးကြီး** စာသား",
  ].join("\n");

  assert.equal(
    recapToSpeech(input),
    "စက်ရုပ် ခေတ် ဒီဗီဒီယိုမှာ စက်ရုပ်တွေအကြောင်း ပြောမယ်။ ပထမ အချက် ဒုတိယ အချက် အရေးကြီး စာသား",
  );
});

test("recapToSpeech cuts at a Myanmar sentence boundary", () => {
  const text = `${"က".repeat(20)}။ ${"ခ".repeat(20)}။ ${"ဂ".repeat(20)}။`;
  const out = recapToSpeech(text, 45);
  assert.ok(out.length <= 45);
  assert.ok(out.endsWith("။"));
});

test("pickTtsProvider prefers the self-hosted worker, then azure, google, chatanywhere", () => {
  assert.equal(pickTtsProvider({ TTS_WORKER_URL: "https://tts.example" }), "worker");
  assert.equal(
    pickTtsProvider({ TTS_WORKER_URL: "https://tts.example", AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "s" }),
    "worker",
  );
  assert.equal(
    pickTtsProvider({ AZURE_SPEECH_KEY: "k", AZURE_SPEECH_REGION: "s", GOOGLE_TTS_API_KEY: "g" }),
    "azure",
  );
  assert.equal(pickTtsProvider({ AZURE_SPEECH_KEY: "k", GOOGLE_TTS_API_KEY: "g" }), "google");
  assert.equal(pickTtsProvider({ CHATANYWHERE_API_KEY: "c" }), "chatanywhere");
  assert.equal(pickTtsProvider({}), "none");
  assert.equal(
    pickTtsProvider({ TTS_PROVIDER: "google", TTS_WORKER_URL: "https://tts.example" }),
    "google",
  );
});

test("buildSsml escapes text and names the Nilar voice", () => {
  const ssml = buildSsml('a < b & "c"', "my-MM-NilarNeural");
  assert.match(ssml, /<voice name="my-MM-NilarNeural">/);
  assert.match(ssml, /a &lt; b &amp; &quot;c&quot;/);
  assert.equal(escapeXml("'"), "&apos;");
});

class FakeKV {
  constructor() { this.store = new Map(); }
  async get(key, type) {
    const value = this.store.get(key);
    if (value === undefined) return null;
    return type === "json" ? JSON.parse(value) : value;
  }
  async put(key, value) { this.store.set(key, value); }
  async delete(key) { this.store.delete(key); }
}

test("synthesize calls the configured TTS engine with voice and rate", async () => {
  const { synthesize } = await import("../src/services/tts.js");
  const { setTtsEngine } = await import("../src/lib/settings.js");

  let captured = null;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    captured = { url: String(url), body: JSON.parse(init.body) };
    return new Response(new Uint8Array([1, 2, 3, 4]), { headers: { "content-type": "audio/mpeg" } });
  };

  try {
    const env = { QUOTA: new FakeKV(), TTS_PROVIDER: "auto", TTS_MAX_CHARS: "3000" };
    await setTtsEngine(env, { url: "https://tts.example.com", voice: "my-MM-NilarNeural", rate: "+10%" });

    const out = await synthesize(env, "🎬 ခေါင်းစဉ်: စက်ရုပ်\nမင်္ဂလာပါ");
    assert.equal(out.provider, "engine");
    assert.equal(out.contentType, "audio/mpeg");
    assert.equal(out.voiceLabel, "my-MM-NilarNeural");
    assert.equal(captured.url, "https://tts.example.com/tts");
    assert.equal(captured.body.voice, "my-MM-NilarNeural");
    assert.equal(captured.body.rate, "+10%");
    assert.ok(!captured.body.text.includes("🎬"));
  } finally {
    globalThis.fetch = original;
  }
});

test("synthesize reports engine failures", async () => {
  const { synthesize } = await import("../src/services/tts.js");
  const { setTtsEngine } = await import("../src/lib/settings.js");

  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("nope", { status: 502 });

  try {
    const env = { QUOTA: new FakeKV(), TTS_PROVIDER: "auto" };
    await setTtsEngine(env, { url: "https://tts.example.com" });
    await assert.rejects(() => synthesize(env, "မင်္ဂလာပါ"), /အသံ ထုတ်လုပ်မှု မအောင်မြင်ပါ/);
  } finally {
    globalThis.fetch = original;
  }
});

test("probeEngine confirms the backend returns audio", async () => {
  const { probeEngine } = await import("../src/services/tts.js");
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response(new Uint8Array(4096), { headers: { "content-type": "audio/mpeg" } });
  try {
    const result = await probeEngine({ url: "https://tts.example.com" });
    assert.equal(result.ok, true);
    assert.match(result.detail, /4096 bytes/);
  } finally {
    globalThis.fetch = original;
  }
});

test("probeEngine reports a broken backend", async () => {
  const { probeEngine } = await import("../src/services/tts.js");
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("nope", { status: 502 });
  try {
    const result = await probeEngine({ url: "https://tts.example.com" });
    assert.equal(result.ok, false);
    assert.match(result.detail, /502/);
  } finally {
    globalThis.fetch = original;
  }
});

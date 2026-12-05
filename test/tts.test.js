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

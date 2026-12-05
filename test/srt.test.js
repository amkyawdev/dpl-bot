import test from "node:test";
import assert from "node:assert/strict";
import { buildSrt, srtFileName, splitNarration } from "../src/lib/srt.js";

test("splitNarration keeps Burmese sentence endings", () => {
  assert.deepEqual(splitNarration("ပထမ။ ဒုတိယ။"), ["ပထမ။", "ဒုတိယ။"]);
});

test("buildSrt numbers cues and writes timestamps", () => {
  const srt = buildSrt("ပထမ။ ဒုတိယ။", 10);
  assert.match(srt, /^1\n00:00:00,000 --> \d{2}:\d{2}:\d{2},\d{3}\nပထမ။/);
  assert.match(srt, /\n2\n/);
  assert.ok(srt.endsWith("\n"));
});

test("buildSrt estimates a duration when none is provided", () => {
  const srt = buildSrt("က".repeat(140));
  assert.match(srt, /00:00:00,000 --> 00:00:10,000/);
});

test("srtFileName uses the movie name", () => {
  assert.equal(srtFileName("My Movie"), "My Movie recap.srt");
  assert.equal(srtFileName(""), "movie recap.srt");
});

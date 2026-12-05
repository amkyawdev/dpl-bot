import test from "node:test";
import assert from "node:assert/strict";
import { PHASES, renderProgress } from "../src/lib/progress.js";

test("renderProgress shows the scripted phase, bar and elapsed time", () => {
  const text = renderProgress({ frame: 3, phaseIndex: 2, elapsedSec: 42 });
  assert.match(text, /I am writing a Recap\./);
  assert.match(text, /55%/);
  assert.match(text, /⏱ 42s/);
  assert.match(text, /[▰▱]{10}/);
});

test("renderProgress replaces the movie name", () => {
  const text = renderProgress({ frame: 1, phaseIndex: 3, title: "My Movie" });
  assert.match(text, /My Movie recap\.srt/);

  const mp3 = renderProgress({ frame: 1, phaseIndex: 5, title: "My Movie" });
  assert.match(mp3, /My Movie tts\.mp3/);
});

test("renderProgress clamps out-of-range phases", () => {
  assert.match(renderProgress({ phaseIndex: 99, title: "X" }), /X tts\.mp3/);
  assert.match(renderProgress({ phaseIndex: -5 }), /I got your link\./);
});

test("phases are ordered by progress", () => {
  const pcts = PHASES.map((p) => p.pct);
  assert.deepEqual(pcts, [...pcts].sort((a, b) => a - b));
});

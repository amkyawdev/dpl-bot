import test from "node:test";
import assert from "node:assert/strict";
import { PHASES, renderProgress } from "../src/lib/progress.js";

test("renderProgress shows the active phase, bar and elapsed time", () => {
  const text = renderProgress({ frame: 3, phaseIndex: 3, elapsedSec: 42 });
  assert.match(text, /အသံမှ စာသား ပြောင်းနေသည်/);
  assert.match(text, /62%/);
  assert.match(text, /⏱ 42s/);
  assert.match(text, /[▰▱]{10}/);
});

test("renderProgress clamps out-of-range phases", () => {
  assert.match(renderProgress({ phaseIndex: 99 }), /အပြီးသတ် ပြင်ဆင်နေသည်/);
  assert.match(renderProgress({ phaseIndex: -5 }), /လင့်ခ် စစ်ဆေးနေသည်/);
});

test("phases are ordered by progress", () => {
  const pcts = PHASES.map((p) => p.pct);
  assert.deepEqual(pcts, [...pcts].sort((a, b) => a - b));
});

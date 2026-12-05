import test from "node:test";
import assert from "node:assert/strict";
import {
  chunkText,
  cleanTranscript,
  escapeHtml,
  formatDuration,
  progressBar,
  safeFilename,
} from "../src/lib/text.js";
import { splitForTelegram } from "../src/lib/telegram.js";

test("chunkText keeps short text whole", () => {
  assert.deepEqual(chunkText("မင်္ဂလာပါ", 100), ["မင်္ဂလာပါ"]);
});

test("chunkText splits on sentence boundaries and respects the limit", () => {
  const text = "ပထမစာကြောင်း။ ".repeat(20) + "ဒုတိယစာကြောင်း။".repeat(20);
  const chunks = chunkText(text, 120);
  assert.ok(chunks.length > 1);
  for (const chunk of chunks) assert.ok(chunk.length <= 120, `too long: ${chunk.length}`);
  assert.equal(chunks.join("").replace(/\s+/g, ""), text.replace(/\s+/g, ""));
});

test("chunkText hard-splits a single oversized sentence", () => {
  const chunks = chunkText("x".repeat(250), 100);
  assert.deepEqual(chunks.map((c) => c.length), [100, 100, 50]);
});

test("cleanTranscript collapses whitespace and drops music tags", () => {
  assert.equal(cleanTranscript("[Music]\n\n hello   world "), "hello world");
});

test("formatDuration handles minutes and hours", () => {
  assert.equal(formatDuration(0), "0:00");
  assert.equal(formatDuration(75), "1:15");
  assert.equal(formatDuration(3725), "1:02:05");
});

test("safeFilename strips path characters and picks an extension", () => {
  assert.equal(safeFilename("a/b:c*d", "video", "video/mp4"), "a b c d.mp4");
  assert.equal(safeFilename("", "audio", "audio/mpeg"), "media.mp3");
  assert.equal(safeFilename("clip", "audio", "audio/mp4"), "clip.m4a");
});

test("progressBar fills proportionally", () => {
  assert.equal(progressBar(0), "▱▱▱▱▱▱▱▱▱▱");
  assert.equal(progressBar(50), "▰▰▰▰▰▱▱▱▱▱");
  assert.equal(progressBar(100), "▰▰▰▰▰▰▰▰▰▰");
});

test("escapeHtml neutralises telegram markup", () => {
  assert.equal(escapeHtml("<b>&</b>"), "&lt;b&gt;&amp;&lt;/b&gt;");
});

test("splitForTelegram never exceeds the limit", () => {
  const text = "line\n".repeat(2000);
  const parts = splitForTelegram(text, 4000);
  assert.ok(parts.length > 1);
  for (const part of parts) assert.ok(part.length <= 4000);
});

test("splitForTelegram never cuts an HTML entity in half", () => {
  const text = `${"a".repeat(3990)}&amp; tail`;
  for (const part of splitForTelegram(text, 4000)) {
    assert.equal((part.match(/&/g) || []).length, (part.match(/&amp;/g) || []).length);
  }
});

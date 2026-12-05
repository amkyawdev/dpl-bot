import test from "node:test";
import assert from "node:assert/strict";
import { extractUrl, parseTarget, youtubeId } from "../src/lib/urls.js";

test("extractUrl pulls the first http(s) link", () => {
  assert.equal(extractUrl("ကြည့်ပါ https://youtu.be/abc123?t=5။"), "https://youtu.be/abc123?t=5");
  assert.equal(extractUrl("no link here"), null);
});

test("parseTarget accepts TikTok video links", () => {
  const t = parseTarget("https://www.tiktok.com/@user/video/7312345678901234567");
  assert.equal(t.platform, "tiktok");
  assert.equal(t.id, "7312345678901234567");
});

test("parseTarget accepts TikTok short links", () => {
  const t = parseTarget("https://vm.tiktok.com/ZMabc123/");
  assert.equal(t.platform, "tiktok");
  assert.equal(t.id, "ZMabc123");
});

test("parseTarget accepts every YouTube link shape", () => {
  assert.equal(parseTarget("https://www.youtube.com/watch?v=dQw4w9WgXcQ").id, "dQw4w9WgXcQ");
  assert.equal(parseTarget("https://youtu.be/dQw4w9WgXcQ").id, "dQw4w9WgXcQ");
  assert.equal(parseTarget("https://m.youtube.com/shorts/dQw4w9WgXcQ").id, "dQw4w9WgXcQ");
  assert.equal(parseTarget("https://www.youtube.com/live/dQw4w9WgXcQ").id, "dQw4w9WgXcQ");
});

test("youtubeId returns null without an id", () => {
  assert.equal(youtubeId(new URL("https://www.youtube.com/feed/trending")), null);
});

test("parseTarget rejects unsupported hosts and schemes", () => {
  assert.equal(parseTarget("https://vimeo.com/12345"), null);
  assert.equal(parseTarget("ftp://youtube.com/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(parseTarget("https://evil.example/youtube.com/watch?v=x"), null);
  assert.equal(parseTarget("not a url"), null);
});

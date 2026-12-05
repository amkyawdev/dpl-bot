export function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function cleanTranscript(raw = "") {
  return String(raw)
    .replace(/\[\s*(music|applause|laughter|ဂီတ)\s*\]/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function chunkText(text, maxChars = 12000) {
  const clean = String(text).trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.match(/[^.!?။]+[.!?။]*\s*/g) || [clean];
  const chunks = [];
  let current = "";

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      if (current) {
        chunks.push(current.trim());
        current = "";
      }
      for (let i = 0; i < sentence.length; i += maxChars) {
        chunks.push(sentence.slice(i, i + maxChars).trim());
      }
      continue;
    }
    if (current.length + sentence.length > maxChars) {
      chunks.push(current.trim());
      current = "";
    }
    current += sentence;
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.filter(Boolean);
}

export function formatDuration(totalSeconds = 0) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

export function truncate(text, maxChars) {
  const value = String(text);
  return value.length <= maxChars ? value : `${value.slice(0, maxChars)}…`;
}

export function safeFilename(title, kind, contentType) {
  const ext = kind === "video"
    ? (/webm/i.test(contentType) ? "webm" : "mp4")
    : (/mp4|m4a/i.test(contentType) ? "m4a" : "mp3");
  const base = String(title || "media")
    .normalize("NFKC")
    .replace(/[\\/:*?"<>|\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60) || "media";
  return `${base}.${ext}`;
}

export function progressBar(pct, blocks = 10) {
  const filled = Math.max(0, Math.min(blocks, Math.round((pct / 100) * blocks)));
  return "▰".repeat(filled) + "▱".repeat(blocks - filled);
}

export function safeBase(title, fallback = "movie") {
  const base = String(title || fallback)
    .normalize("NFKC")
    .replace(/[\\/:*?"<>|\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return base || fallback;
}

function stamp(seconds) {
  const total = Math.max(0, seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = Math.floor(total % 60);
  const ms = Math.round((total - Math.floor(total)) * 1000);
  const pad = (n, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms, 3)}`;
}

export function splitNarration(text) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  if (!clean) return [];
  return clean
    .split(/(?<=။)\s*/u)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function buildSrt(text, durationSec) {
  const lines = splitNarration(text);
  if (!lines.length) return "";

  const chars = lines.reduce((n, line) => n + line.length, 0);
  const total = Number(durationSec) > 0 ? Number(durationSec) : Math.max(8, chars / 14);

  let at = 0;
  const blocks = lines.map((line, index) => {
    const share = (line.length / chars) * total;
    const start = at;
    const end = index === lines.length - 1 ? total : at + share;
    at = end;
    return `${index + 1}\n${stamp(start)} --> ${stamp(end)}\n${line}`;
  });

  return `${blocks.join("\n\n")}\n`;
}

export function srtFileName(title) {
  if (!title) return "recap.srt";
  const base = String(title)
    .normalize("NFKC")
    .replace(/[\\/:*?"<>|\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60) || "movie";
  return `${base} recap.srt`;
}

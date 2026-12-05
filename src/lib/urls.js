const URL_RE = /https?:\/\/[^\s<>"'`]+/i;

export function extractUrl(text = "") {
  const match = text.match(URL_RE);
  if (!match) return null;
  return match[0].replace(/[\s),.!?;:'"»”’။၊]+$/u, "");
}

const HOSTS = {
  tiktok: new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"]),
  youtube: new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]),
};

export function parseTarget(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return null;

  const host = url.hostname.toLowerCase();
  if (HOSTS.tiktok.has(host)) {
    return { platform: "tiktok", url: url.toString(), id: tiktokId(url.pathname) };
  }
  if (HOSTS.youtube.has(host)) {
    const id = youtubeId(url);
    if (!id) return null;
    return { platform: "youtube", url: url.toString(), id };
  }
  return null;
}

function tiktokId(pathname) {
  const m = pathname.match(/\/video\/(\d+)/) || pathname.match(/\/v\/(\d+)/);
  if (m) return m[1];
  return pathname.replace(/^\/+|\/+$/g, "") || null;
}

export function youtubeId(url) {
  if (url.hostname.toLowerCase() === "youtu.be") {
    return url.pathname.slice(1).split("/")[0] || null;
  }
  const v = url.searchParams.get("v");
  if (v) return v;
  const m = url.pathname.match(/\/(shorts|embed|live|v)\/([\w-]{6,})/);
  return m ? m[2] : null;
}

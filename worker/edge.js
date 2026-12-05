// Free Edge TTS ("Nilar") over the Microsoft read-aloud websocket.
const TRUSTED = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";

function escapeXml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function secMsGec() {
  const ticks = Math.floor((Date.now() / 1000 + 11644473600) / 300) * 300 * 1e7;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${ticks.toFixed(0)}${TRUSTED}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export async function synthesizeEdge(text, voice = "my-MM-NilarNeural", rate = "+0%") {
  const gec = await secMsGec();
  const url =
    "https://api.msedgeservices.com/tts/cognitiveservices/websocket/v1" +
    `?TrustedClientToken=${TRUSTED}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=1-130.0.2849.68` +
    `&ConnectionId=${crypto.randomUUID().replace(/-/g, "")}`;

  const resp = await fetch(url, {
    headers: {
      Upgrade: "websocket",
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0",
      Origin: "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold",
    },
  });

  const ws = resp.webSocket;
  if (!ws) throw new Error(`websocket upgrade failed: HTTP ${resp.status}`);
  ws.accept();

  const ssml =
    "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='my-MM'>" +
    `<voice name='${escapeXml(voice)}'><prosody pitch='+0Hz' rate='${escapeXml(rate)}' volume='+0%'>` +
    `${escapeXml(text)}</prosody></voice></speak>`;
  const ts = new Date().toISOString();
  const chunks = [];

  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("edge tts timeout")), 25000);
    ws.addEventListener("message", (ev) => {
      if (typeof ev.data === "string") {
        if (ev.data.includes("Path:turn.end")) {
          clearTimeout(timer);
          resolve();
        }
        return;
      }
      const buf = new Uint8Array(ev.data);
      const headerLen = (buf[0] << 8) | buf[1];
      const header = new TextDecoder().decode(buf.slice(2, 2 + headerLen));
      if (header.includes("Path:audio")) chunks.push(buf.slice(2 + headerLen));
    });
    ws.addEventListener("error", () => {
      clearTimeout(timer);
      reject(new Error("edge tts websocket error"));
    });
    ws.addEventListener("close", () => {
      clearTimeout(timer);
      resolve();
    });
  });

  ws.send(
    `X-Timestamp:${ts}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
      JSON.stringify({
        context: {
          synthesis: {
            audio: {
              metadataoptions: { sentenceBoundaryEnabled: "false", wordBoundaryEnabled: "false" },
              outputFormat: "audio-24khz-48kbitrate-mono-mp3",
            },
          },
        },
      }),
  );
  ws.send(
    `X-RequestId:${crypto.randomUUID().replace(/-/g, "")}\r\nContent-Type:application/ssml+xml\r\n` +
      `X-Timestamp:${ts}Z\r\nPath:ssml\r\n\r\n${ssml}`,
  );

  await done;
  try { ws.close(); } catch {}

  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

const DEFAULT_SPACE = "https://usoemoe53-myanmar-tts.hf.space";

export async function synthesizeHf(spaceUrl, text, token) {
  const base = (spaceUrl || DEFAULT_SPACE).replace(/\/+$/, "");
  const auth = token ? { authorization: `Bearer ${token}` } : {};

  const submit = await fetch(`${base}/gradio_api/call/predict`, {
    method: "POST",
    headers: { "content-type": "application/json", ...auth },
    body: JSON.stringify({ data: [text] }),
  });
  if (!submit.ok) throw new Error(`submit HTTP ${submit.status}`);

  const { event_id: eventId } = await submit.json();
  if (!eventId) throw new Error("no event id");

  const stream = await fetch(`${base}/gradio_api/call/predict/${eventId}`, { headers: auth });
  if (!stream.ok) throw new Error(`stream HTTP ${stream.status}`);

  const body = await stream.text();
  const match = body.match(/event: complete\s*\ndata: (.+)/);
  if (!match) throw new Error("no complete event");

  const data = JSON.parse(match[1]);
  const fileUrl = data?.[0]?.url;
  if (!fileUrl) throw new Error("no audio url");

  const audio = await fetch(fileUrl, { headers: auth });
  if (!audio.ok) throw new Error(`audio HTTP ${audio.status}`);

  return {
    bytes: new Uint8Array(await audio.arrayBuffer()),
    contentType: audio.headers.get("content-type") || "audio/wav",
  };
}

import * as lamejs from "@breezystack/lamejs";

function readId(view, offset) {
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3),
  );
}

export function wavToMp3(wavBytes, bitrate = 32) {
  const bytes = wavBytes instanceof Uint8Array ? wavBytes : new Uint8Array(wavBytes);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (readId(view, 0) !== "RIFF" || readId(view, 8) !== "WAVE") {
    throw new Error("not a wav file");
  }

  let offset = 12;
  let channels = 1;
  let sampleRate = 16000;
  let bits = 16;
  let dataOffset = -1;
  let dataLength = 0;

  while (offset + 8 <= bytes.length) {
    const id = readId(view, offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === "fmt ") {
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bits = view.getUint16(body + 14, true);
    } else if (id === "data") {
      dataOffset = body;
      dataLength = Math.min(size, bytes.length - body);
      break;
    }
    offset = body + size + (size % 2);
  }

  if (dataOffset < 0) throw new Error("wav has no data chunk");
  if (bits !== 16) throw new Error(`unsupported wav bit depth: ${bits}`);

  const sampleCount = Math.floor(dataLength / 2);
  const samples = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    samples[i] = view.getInt16(dataOffset + i * 2, true);
  }

  const encoder = new lamejs.Mp3Encoder(channels, sampleRate, bitrate);
  const chunks = [];
  for (let i = 0; i < sampleCount; i += 1152) {
    const piece = samples.subarray(i, i + 1152);
    const buffer = channels === 1
      ? encoder.encodeBuffer(piece)
      : encoder.encodeBuffer(piece, piece);
    if (buffer.length) chunks.push(new Uint8Array(buffer));
  }
  const tail = encoder.flush();
  if (tail.length) chunks.push(new Uint8Array(tail));

  const total = chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}

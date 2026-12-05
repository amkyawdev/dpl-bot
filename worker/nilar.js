import { IsomorphicEdgeTTS } from "./vendor/edge-tts/src/isomorphic-simple.js";

export async function synthesizeNilar(text, voice = "my-MM-NilarNeural", rate = "+0%") {
  const tts = new IsomorphicEdgeTTS(text, voice, { rate });
  const result = await tts.synthesize();
  const buffer = await result.audio.arrayBuffer();
  return new Uint8Array(buffer);
}

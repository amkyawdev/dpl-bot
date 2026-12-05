import { DEFAULT_MODEL, isKnownModel } from "../config.js";
import { getStore } from "./store.js";

const MODEL_KEY = "model:global";
const RESOLVER_KEY = "resolver";
const TTS_KEY = "tts:engine";

export async function getGlobalModel(env) {
  const stored = await getStore(env).get(MODEL_KEY);
  if (isKnownModel(stored)) return stored;
  return isKnownModel(env.DEFAULT_MODEL) ? env.DEFAULT_MODEL : DEFAULT_MODEL;
}

export async function setGlobalModel(env, model) {
  if (!isKnownModel(model)) return false;
  await getStore(env).put(MODEL_KEY, model);
  return true;
}

export async function getResolver(env) {
  const stored = await getStore(env).get(RESOLVER_KEY, "json");
  if (!stored) {
    return {
      cobaltUrl: env.COBALT_API_URL || "",
      cobaltKey: env.COBALT_API_KEY || "",
      pipedUrl: env.PIPED_API_URL || "",
    };
  }
  return {
    cobaltUrl: stored.cobaltUrl ?? "",
    cobaltKey: stored.cobaltKey ?? "",
    pipedUrl: stored.pipedUrl ?? "",
  };
}

export async function setResolver(env, patch) {
  const current = await getResolver(env);
  const next = { ...current, ...patch };
  await getStore(env).put(RESOLVER_KEY, JSON.stringify(next));
  return next;
}

export async function getTtsEngine(env) {
  const stored = await getStore(env).get(TTS_KEY, "json");
  if (!stored) {
    return {
      url: env.TTS_ENGINE_URL || "",
      voice: env.TTS_ENGINE_VOICE || "my-MM-NilarNeural",
      rate: env.TTS_ENGINE_RATE || "+0%",
    };
  }
  return {
    url: stored.url ?? "",
    voice: stored.voice ?? "my-MM-NilarNeural",
    rate: stored.rate ?? "+0%",
  };
}

export async function setTtsEngine(env, patch) {
  const current = await getTtsEngine(env);
  const next = { ...current, ...patch };
  await getStore(env).put(TTS_KEY, JSON.stringify(next));
  return next;
}

import { DEFAULT_MODEL, MODELS, isKnownModel } from "../config.js";
import { getStore } from "./store.js";

const MODEL_KEY = "model:global";
const RESOLVER_KEY = "resolver";
const TTS_KEY = "tts:engine";
const MODELS_KEY = "models:list";

export async function getModels(env) {
  const stored = await getStore(env).get(MODELS_KEY, "json");
  if (Array.isArray(stored) && stored.length) return stored;
  return MODELS.map((m) => ({ id: m.id, label: m.label }));
}

async function saveModels(env, list) {
  await getStore(env).put(MODELS_KEY, JSON.stringify(list));
  return list;
}

export async function addModel(env, id, label) {
  if (!/^[a-z0-9.\-]{2,64}$/.test(id)) return { ok: false, error: "invalid id" };
  const list = await getModels(env);
  if (list.some((m) => m.id === id)) return { ok: false, error: "already exists" };
  list.push({ id, label: label || id });
  await saveModels(env, list);
  return { ok: true, list };
}

export async function removeModel(env, id) {
  const list = await getModels(env);
  if (list.length <= 1) return { ok: false, error: "last model" };
  const next = list.filter((m) => m.id !== id);
  if (next.length === list.length) return { ok: false, error: "not found" };
  await saveModels(env, next);
  return { ok: true, list: next };
}

export async function resetModels(env) {
  await getStore(env).delete(MODELS_KEY);
  return getModels(env);
}

export async function getGlobalModel(env) {
  const list = await getModels(env);
  const stored = await getStore(env).get(MODEL_KEY);
  if (stored && list.some((m) => m.id === stored)) return stored;

  const fallback = env.DEFAULT_MODEL;
  if (fallback && list.some((m) => m.id === fallback)) return fallback;
  return list[0].id;
}

export async function setGlobalModel(env, model) {
  const list = await getModels(env);
  if (!list.some((m) => m.id === model)) return false;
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

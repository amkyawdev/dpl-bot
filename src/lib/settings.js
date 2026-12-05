import { DEFAULT_MODEL, isKnownModel } from "../config.js";
import { getStore } from "./store.js";

const MODEL_KEY = "model:global";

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

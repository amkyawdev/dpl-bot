import { DEFAULT_MODEL, isKnownModel } from "../config.js";
import { getStore } from "./store.js";

const modelKey = (userId) => `m:${userId}`;
const lockKey = (userId) => `lock:${userId}`;

export async function getModel(env, userId) {
  const stored = await getStore(env).get(modelKey(userId));
  if (isKnownModel(stored)) return stored;
  return isKnownModel(env.DEFAULT_MODEL) ? env.DEFAULT_MODEL : DEFAULT_MODEL;
}

export async function setModel(env, userId, model) {
  if (!isKnownModel(model)) return false;
  await getStore(env).put(modelKey(userId), model);
  return true;
}

export async function acquireLock(env, userId, ttlSeconds = 600) {
  const store = getStore(env);
  if (await store.get(lockKey(userId))) return false;
  await store.put(lockKey(userId), "1", { expirationTtl: ttlSeconds });
  return true;
}

export async function releaseLock(env, userId) {
  await getStore(env).delete(lockKey(userId));
}

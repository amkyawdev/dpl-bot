import { DEFAULT_MODEL, isKnownModel } from "../config.js";

const modelKey = (userId) => `m:${userId}`;
const lockKey = (userId) => `lock:${userId}`;

export async function getModel(env, userId) {
  const stored = await env.QUOTA.get(modelKey(userId));
  if (isKnownModel(stored)) return stored;
  return isKnownModel(env.DEFAULT_MODEL) ? env.DEFAULT_MODEL : DEFAULT_MODEL;
}

export async function setModel(env, userId, model) {
  if (!isKnownModel(model)) return false;
  await env.QUOTA.put(modelKey(userId), model);
  return true;
}

export async function acquireLock(env, userId, ttlSeconds = 600) {
  if (await env.QUOTA.get(lockKey(userId))) return false;
  await env.QUOTA.put(lockKey(userId), "1", { expirationTtl: ttlSeconds });
  return true;
}

export async function releaseLock(env, userId) {
  await env.QUOTA.delete(lockKey(userId));
}

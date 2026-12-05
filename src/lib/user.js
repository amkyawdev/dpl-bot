import { getStore } from "./store.js";

const lockKey = (userId) => `lock:${userId}`;

export async function acquireLock(env, userId, ttlSeconds = 600) {
  const store = getStore(env);
  if (await store.get(lockKey(userId))) return false;
  await store.put(lockKey(userId), "1", { expirationTtl: ttlSeconds });
  return true;
}

export async function releaseLock(env, userId) {
  await getStore(env).delete(lockKey(userId));
}

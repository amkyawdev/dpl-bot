import { getStore } from "./store.js";

export const DAY_MS = 86_400_000;
export const MYANMAR_OFFSET_MS = 6.5 * 3_600_000;

export function dayKey(date = new Date()) {
  return new Date(date.getTime() + MYANMAR_OFFSET_MS).toISOString().slice(0, 10);
}

export function resetAt(date = new Date()) {
  const shifted = new Date(date.getTime() + MYANMAR_OFFSET_MS);
  const nextMidnight = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate() + 1,
  );
  return new Date(nextMidnight - MYANMAR_OFFSET_MS);
}

export function secondsUntilReset(date = new Date()) {
  return Math.max(60, Math.ceil((resetAt(date).getTime() - date.getTime()) / 1000));
}

export function quotaKey(userId, day) {
  return `q:${userId}:${day}`;
}

export function isAdmin(env, userId) {
  const ids = String(env.ADMIN_ID || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return ids.includes(String(userId));
}

export async function readQuota(env, userId, limit, now = new Date()) {
  const day = dayKey(now);
  const store = getStore(env);
  const record = await store.get(quotaKey(userId, day), "json");
  const used = record?.used ?? 0;
  const resetsIn = secondsUntilReset(now);

  if (isAdmin(env, userId)) {
    return { day, used, limit, remaining: Infinity, resetsIn, unlimited: true };
  }
  return {
    day,
    used,
    limit,
    remaining: Math.max(0, limit - used),
    resetsIn,
  };
}

export async function reserveQuota(env, userId, limit, now = new Date()) {
  const quota = await readQuota(env, userId, limit, now);
  if (quota.unlimited) return { ...quota, allowed: true };
  if (quota.used >= limit) return { ...quota, allowed: false };

  const used = quota.used + 1;
  const store = getStore(env);
  await store.put(
    quotaKey(userId, quota.day),
    JSON.stringify({ used, at: now.toISOString() }),
    { expirationTtl: secondsUntilReset(now) + 3_600 },
  );
  return { ...quota, used, remaining: limit - used, allowed: true };
}

export async function refundQuota(env, userId, now = new Date()) {
  if (isAdmin(env, userId)) return;
  const quota = await readQuota(env, userId, 0, now);
  if (quota.used <= 0) return;
  const store = getStore(env);
  await store.put(
    quotaKey(userId, quota.day),
    JSON.stringify({ used: quota.used - 1, at: now.toISOString() }),
    { expirationTtl: secondsUntilReset(now) + 3_600 },
  );
}

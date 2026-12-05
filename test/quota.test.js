import test from "node:test";
import assert from "node:assert/strict";
import {
  dayKey,
  isAdmin,
  readQuota,
  refundQuota,
  reserveQuota,
  resetAt,
  secondsUntilReset,
} from "../src/lib/quota.js";

class FakeKV {
  constructor() {
    this.store = new Map();
  }
  async get(key, type) {
    const value = this.store.get(key);
    if (value === undefined) return null;
    return type === "json" ? JSON.parse(value) : value;
  }
  async put(key, value) {
    this.store.set(key, value);
  }
  async delete(key) {
    this.store.delete(key);
  }
}

const env = { QUOTA: new FakeKV() };

test("dayKey follows Myanmar time (UTC+6:30)", () => {
  assert.equal(dayKey(new Date("2026-12-05T17:00:00Z")), "2026-12-05");
  assert.equal(dayKey(new Date("2026-12-05T17:31:00Z")), "2026-12-06");
});

test("resetAt is the next Myanmar midnight", () => {
  const reset = resetAt(new Date("2026-12-05T17:00:00Z"));
  assert.equal(reset.toISOString(), "2026-12-05T17:30:00.000Z");
});

test("secondsUntilReset is never below a minute", () => {
  assert.equal(secondsUntilReset(new Date("2026-12-05T17:00:00Z")), 1800);
  assert.equal(secondsUntilReset(new Date("2026-12-05T17:29:59Z")), 60);
});

test("reserveQuota allows exactly DAILY_LIMIT runs and then blocks", async () => {
  const user = 42;
  const now = new Date("2026-12-05T03:00:00Z");
  const limit = 3;

  for (let i = 1; i <= limit; i += 1) {
    const res = await reserveQuota(env, user, limit, now);
    assert.equal(res.allowed, true);
    assert.equal(res.used, i);
    assert.equal(res.remaining, limit - i);
  }

  const blocked = await reserveQuota(env, user, limit, now);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
});

test("refundQuota returns one run to the user", async () => {
  const user = 7;
  const now = new Date("2026-12-05T03:00:00Z");
  await reserveQuota(env, user, 3, now);
  await refundQuota(env, user, now);
  const quota = await readQuota(env, user, 3, now);
  assert.equal(quota.used, 0);
});

test("a new Myanmar day starts from zero", async () => {
  const user = 99;
  const before = new Date("2026-12-05T17:29:00Z");
  const after = new Date("2026-12-05T17:31:00Z");
  await reserveQuota(env, user, 3, before);
  const next = await readQuota(env, user, 3, after);
  assert.equal(next.used, 0);
});

test("isAdmin matches exact ids from a comma separated list", () => {
  assert.equal(isAdmin({ ADMIN_ID: "7471069920" }, 7471069920), true);
  assert.equal(isAdmin({ ADMIN_ID: "1, 7471069920 ,3" }, 7471069920), true);
  assert.equal(isAdmin({ ADMIN_ID: "1,2" }, 3), false);
  assert.equal(isAdmin({}, 1), false);
});

test("admin runs are never limited", async () => {
  const adminEnv = { QUOTA: new FakeKV(), ADMIN_ID: "7471069920" };
  const now = new Date("2026-12-05T03:00:00Z");

  for (let i = 0; i < 10; i += 1) {
    const res = await reserveQuota(adminEnv, 7471069920, 3, now);
    assert.equal(res.allowed, true);
    assert.equal(res.unlimited, true);
    assert.equal(res.remaining, Infinity);
  }

  const quota = await readQuota(adminEnv, 7471069920, 3, now);
  assert.equal(quota.unlimited, true);
});

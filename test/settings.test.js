import test from "node:test";
import assert from "node:assert/strict";
import { getResolver, setResolver } from "../src/lib/settings.js";

class FakeKV {
  constructor() { this.store = new Map(); }
  async get(key, type) {
    const value = this.store.get(key);
    if (value === undefined) return null;
    return type === "json" ? JSON.parse(value) : value;
  }
  async put(key, value) { this.store.set(key, value); }
  async delete(key) { this.store.delete(key); }
}

test("resolver settings fall back to environment values", async () => {
  const env = { QUOTA: new FakeKV(), COBALT_API_URL: "https://cobalt.env", COBALT_API_KEY: "envkey" };
  const resolver = await getResolver(env);
  assert.equal(resolver.cobaltUrl, "https://cobalt.env");
  assert.equal(resolver.cobaltKey, "envkey");
  assert.equal(resolver.pipedUrl, "");
});

test("resolver settings can be overridden and cleared", async () => {
  const env = { QUOTA: new FakeKV(), COBALT_API_URL: "https://cobalt.env" };
  await setResolver(env, { cobaltUrl: "https://cobalt.new", cobaltKey: "k2", pipedUrl: "https://piped.new" });

  let resolver = await getResolver(env);
  assert.equal(resolver.cobaltUrl, "https://cobalt.new");
  assert.equal(resolver.cobaltKey, "k2");
  assert.equal(resolver.pipedUrl, "https://piped.new");

  await setResolver(env, { cobaltUrl: "", cobaltKey: "", pipedUrl: "" });
  resolver = await getResolver(env);
  assert.equal(resolver.cobaltUrl, "");
  assert.equal(resolver.pipedUrl, "");
});

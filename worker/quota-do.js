// Durable Object key/value store with per-key expiry, used when KV is unavailable.
export class QuotaDO {
  constructor(state) {
    this.storage = state.storage;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const key = url.searchParams.get("key");
    if (!key) return new Response("missing key", { status: 400 });

    if (url.pathname === "/get") {
      const record = await this.storage.get(key);
      if (!record) return new Response("null", { status: 404 });
      if (record.e && record.e < Date.now()) {
        await this.storage.delete(key);
        return new Response("null", { status: 404 });
      }
      return new Response(record.v);
    }

    if (url.pathname === "/put") {
      const { value, ttl } = await request.json();
      await this.storage.put(key, {
        v: value,
        e: ttl ? Date.now() + ttl * 1000 : null,
      });
      return new Response("ok");
    }

    if (url.pathname === "/delete") {
      await this.storage.delete(key);
      return new Response("ok");
    }

    return new Response("not found", { status: 404 });
  }
}

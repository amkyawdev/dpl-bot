export function getStore(env) {
  if (env.QUOTA_DO) {
    const id = env.QUOTA_DO.idFromName("quota");
    const stub = env.QUOTA_DO.get(id);
    return {
      async get(key, type) {
        const res = await stub.fetch(`https://do/get?key=${encodeURIComponent(key)}`);
        if (res.status === 404) return null;
        const text = await res.text();
        return type === "json" ? JSON.parse(text) : text;
      },
      async put(key, value, options = {}) {
        await stub.fetch("https://do/put", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key, value, ttl: options.expirationTtl || 0 }),
        });
      },
      async delete(key) {
        await stub.fetch(`https://do/delete?key=${encodeURIComponent(key)}`);
      },
    };
  }

  return {
    get: (key, type) => env.QUOTA.get(key, type),
    put: (key, value, options) => env.QUOTA.put(key, value, options),
    delete: (key) => env.QUOTA.delete(key),
  };
}

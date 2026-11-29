import { openRouterModel } from "./src/ai-models.js";

const TTL = 10 * 60 * 1000;
const LIMIT = 4 * 1024 * 1024;

export function filterFreeModels(data) {
  if (!Array.isArray(data?.data)) throw new Error("Invalid model catalog");
  const seen = new Set();
  return data.data
    .flatMap((model) => {
      if (!model || typeof model.id !== "string" || seen.has(model.id))
        return [];
      const entry = openRouterModel(`openrouter:${model.id}`, model.name);
      // A free suffix alone is not evidence of current zero pricing.
      if (
        !entry ||
        model.pricing?.prompt === undefined ||
        model.pricing?.completion === undefined ||
        !Object.entries(model.pricing).every(
          ([, value]) =>
            typeof value === "string" &&
            value.trim() !== "" &&
            Number.isFinite(Number(value)) &&
            Number(value) === 0,
        ) ||
        !model.architecture?.input_modalities?.includes("text") ||
        !model.architecture?.output_modalities?.includes("text") ||
        (Array.isArray(model.endpoints) &&
          !model.endpoints.includes("/api/v1/chat/completions"))
      )
        return [];
      seen.add(model.id);
      return [entry];
    })
    .slice(0, 500)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createFreeModelDiscovery({
  fetchImpl = fetch,
  now = Date.now,
} = {}) {
  let cache = null;
  let pending = null;
  let retryAfter = 0;
  let lastFailure = null;
  return async function discover() {
    if (cache && now() - cache.updatedAt < TTL)
      return { ...cache, stale: false };
    if (lastFailure && now() < retryAfter) return lastFailure;
    if (pending) return pending;
    pending = Promise.resolve().then(async () => {
      try {
        const response = await fetchImpl(
          "https://openrouter.ai/api/v1/models",
          {
            signal: AbortSignal.timeout(8000),
            redirect: "error",
            headers: { Accept: "application/json" },
          },
        );
        if (
          !response.ok ||
          Number(response.headers.get("content-length")) > LIMIT
        )
          throw new Error("Catalog unavailable");
        const reader = response.body.getReader();
        const chunks = [];
        let size = 0;
        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > LIMIT) {
              await reader.cancel();
              throw new Error("Catalog too large");
            }
            chunks.push(Buffer.from(value));
          }
        } finally {
          reader.releaseLock();
        }
        const models = filterFreeModels(
          JSON.parse(Buffer.concat(chunks).toString("utf8")),
        );
        cache = { models, updatedAt: now() };
        lastFailure = null;
        return { ...cache, stale: false };
      } catch {
        retryAfter = now() + 30000;
        lastFailure = {
          models: cache?.models || [],
          updatedAt: cache?.updatedAt || null,
          stale: true,
          warning:
            "Live free-model discovery is unavailable. Use the free auto router or retry later; no paid models are substituted.",
        };
        return lastFailure;
      } finally {
        pending = null;
      }
    });
    return pending;
  };
}

import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  MODEL_CATALOG,
  PROVIDERS,
  getModel,
  isSupportedModel,
  openRouterModel,
  validateCloudflareAccountId,
} from "../src/ai-models.js";
import { filterFreeModels, createFreeModelDiscovery } from "../free-models.mjs";
import { connectionCredential } from "../credentials.mjs";
import { createSessionStore } from "../session-store.mjs";
import { requestTutor, PROVIDER_ENV } from "../ai.mjs";

const accountId = "a".repeat(32);
const options = {
  apiKey: "fake-free-provider-test-key",
  tutorId: "bud",
  topic: "Gardens",
  context: "The trays are kept beside the north window.",
  messages: [{ role: "user", content: "Where are trays kept?" }],
  cloudflareAccountId: accountId,
};
const entry = (id, extra = {}) => ({
  id,
  name: "A free model",
  pricing: { prompt: "0", completion: "0" },
  architecture: { input_modalities: ["text"], output_modalities: ["text"] },
  ...extra,
});

test("catalog is unique, includes every native provider, and distinguishes paid from trial access", () => {
  assert.equal(MODEL_CATALOG.length, 31);
  assert.equal(
    new Set(MODEL_CATALOG.map((m) => m.id)).size,
    MODEL_CATALOG.length,
  );
  for (const p of PROVIDERS) {
    assert.ok(MODEL_CATALOG.some((m) => m.provider === p.id));
    if (p.id !== "custom") {
      assert.equal(PROVIDER_ENV[p.id], p.env);
      assert.equal(
        connectionCredential({
          provider: p.id,
          apiKey: "fake-native-test-key",
        }),
        "fake-native-test-key",
      );
    }
  }
  assert.equal(PROVIDERS.find((p) => p.id === "cohere").kind, "evaluation");
  assert.equal(PROVIDERS.find((p) => p.id === "cerebras").kind, "trial");
});

test("dynamic OpenRouter IDs are strictly free-only; URL tricks and paid models cannot be selected", () => {
  assert.equal(
    getModel("openrouter:org/model-v1.0:free").model,
    "org/model-v1.0:free",
  );
  assert.ok(isSupportedModel("openrouter:org/model:free"));
  for (const id of [
    null,
    {},
    "__proto__",
    "openrouter:org/model",
    "openrouter:org/model:free?x=paid",
    "openrouter:https://evil.com:free",
    "openrouter:org/../paid:free",
    "openrouter:org/model:free\n",
    "openrouter:org/" + "a".repeat(200) + ":free",
  ]) {
    assert.equal(openRouterModel(id), null);
    assert.equal(isSupportedModel(id), false);
  }
  for (const bad of [
    "../../other-account",
    "https://evil.com",
    "f".repeat(31),
    undefined,
    {},
  ])
    assert.throws(() => validateCloudflareAccountId(bad), /account ID/);
});

test("live discovery filters paid, unknown-price, non-chat, non-text, duplicate and unsafe model entries", () => {
  const data = {
    data: [
      entry("org/good:free"),
      entry("org/good:free"),
      entry("org/paid"),
      entry("org/paid:free", { pricing: { prompt: "0.1", completion: "0" } }),
      entry("org/unknown:free", { pricing: {} }),
      entry("org/request:free", {
        pricing: { prompt: "0", completion: "0", request: "0.1" },
      }),
      entry("org/null:free", { pricing: { prompt: null, completion: "0" } }),
      entry("org/embed:free", {
        architecture: {
          input_modalities: ["text"],
          output_modalities: ["embedding"],
        },
      }),
      entry("org/nonchat:free", { endpoints: ["/api/v1/responses"] }),
      entry("../evil:free"),
      entry("org/image:free", {
        architecture: {
          input_modalities: ["image"],
          output_modalities: ["text"],
        },
      }),
    ],
  };
  assert.deepEqual(
    filterFreeModels(data).map((m) => m.id),
    ["openrouter:org/good:free"],
  );
});

test("discovery deduplicates concurrent calls, caches, retries failures and labels stale results", async () => {
  let calls = 0,
    now = 1000,
    fail = false;
  const discover = createFreeModelDiscovery({
    now: () => now,
    fetchImpl: async (url, init) => {
      calls++;
      assert.equal(url, "https://openrouter.ai/api/v1/models");
      assert.equal(init.headers.Authorization, undefined);
      assert.equal(init.redirect, "error");
      if (fail) throw new Error("private upstream detail");
      return new Response(JSON.stringify({ data: [entry("org/good:free")] }));
    },
  });
  await Promise.all([discover(), discover()]);
  assert.equal(calls, 1);
  assert.equal((await discover()).models.length, 1);
  now += 600001;
  fail = true;
  const stale = await discover();
  assert.equal(stale.stale, true);
  assert.equal(stale.models.length, 1);
  assert.ok(!JSON.stringify(stale).includes("private upstream"));
  await discover();
  assert.equal(calls, 2);
  fail = false;
  now += 30001;
  assert.equal((await discover()).stale, false);
  assert.equal(calls, 3);
});

test("discovery fails closed on oversized and malformed catalogs without substituting paid choices", async () => {
  for (const response of [
    new Response("bad json"),
    new Response("{}"),
    new Response("{}", {
      headers: { "content-length": String(5 * 1024 * 1024) },
    }),
    new Response("x".repeat(4 * 1024 * 1024 + 1)),
  ]) {
    const discover = createFreeModelDiscovery({
      fetchImpl: async () => response,
    });
    const data = await discover();
    assert.deepEqual(data.models, []);
    assert.equal(data.stale, true);
  }
});

for (const model of [
  ...MODEL_CATALOG.filter((m) =>
    ["openrouter", "groq", "cloudflare", "cohere", "cerebras"].includes(
      m.provider,
    ),
  ),
  openRouterModel("openrouter:org/test:free"),
]) {
  test(`${model.id}: fixed native endpoint, secure auth, correct model and file-only verification`, async () => {
    const reply = await requestTutor({
      ...options,
      modelId: model.id,
      sourceOnly: true,
      fetchImpl: async (url, init) => {
        const body = JSON.parse(init.body);
        const expected =
          model.provider === "cloudflare"
            ? `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`
            : PROVIDERS.find((p) => p.id === model.provider).endpoint;
        assert.equal(url, expected);
        assert.equal(init.headers.Authorization, `Bearer ${options.apiKey}`);
        assert.equal(body.model, model.model);
        assert.equal(
          body.messages[0].role,
          model.provider === "cohere" ? "developer" : "system",
        );
        assert.match(body.messages[0].content, /STRICT FILE-ONLY MODE/);
        assert.ok(!init.body.includes(options.apiKey));
        assert.equal(init.redirect, "error");
        if (model.provider === "openrouter") {
          assert.deepEqual(body.provider.max_price, {
            prompt: 0,
            completion: 0,
            request: 0,
          });
          assert.equal(body.models, undefined);
        }
        return {
          ok: true,
          json: async () => ({
            choices: [
              {
                message: {
                  content: JSON.stringify({ excerpts: [options.context] }),
                },
              },
            ],
          }),
        };
      },
    });
    assert.match(reply, /north window/);
    assert.match(reply, /\[Teaching file\]/);
  });
}

test("new Gemini models do not receive the legacy thinkingBudget setting", async () => {
  for (const model of MODEL_CATALOG.filter(
    (m) => m.provider === "google" && m.id !== "gemini-flash",
  )) {
    await requestTutor({
      ...options,
      modelId: model.id,
      fetchImpl: async (url, init) => {
        assert.equal(
          url,
          `https://generativelanguage.googleapis.com/v1beta/models/${model.model}:generateContent`,
        );
        assert.equal(
          JSON.parse(init.body).generationConfig.thinkingConfig.thinkingBudget,
          undefined,
        );
        assert.equal(
          JSON.parse(init.body).generationConfig.thinkingConfig.thinkingLevel,
          "LOW",
        );
        return {
          ok: true,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: "An answer." }] } }],
          }),
        };
      },
    });
  }
});

test("all new provider keys and Cloudflare account config survive independent encrypted sessions", () => {
  const env = {
    VERCEL: "1",
    SESSION_ENCRYPTION_KEY: randomBytes(32).toString("base64url"),
  };
  const a = createSessionStore({ env }),
    b = createSessionStore({ env });
  let cookie;
  const keys = Object.fromEntries(
    ["openrouter", "groq", "cloudflare", "cohere", "cerebras"].map((p) => [
      p,
      `fake-${p}-private-test-key`,
    ]),
  );
  a.save(
    { headers: {} },
    {
      cookie: (name, value) => {
        cookie = `${name}=${value}`;
      },
    },
    keys,
    undefined,
    { cloudflareAccountId: accountId },
  );
  const session = b.read({ headers: { cookie } }).session;
  assert.deepEqual(session.keys, keys);
  assert.equal(session.cloudflareAccountId, accountId);
  assert.ok(!cookie.includes("fake-"));
});

test("Cloudflare account injection is rejected before network and quota errors never fall back", async () => {
  await assert.rejects(
    requestTutor({
      ...options,
      modelId: "cf-llama-8b",
      cloudflareAccountId: "../wrong",
      fetchImpl: () => {
        throw new Error("Should not fetch");
      },
    }),
    /account ID/,
  );
  let calls = 0;
  await assert.rejects(
    requestTutor({
      ...options,
      modelId: "openrouter-free",
      fetchImpl: async () => {
        calls++;
        return { ok: false, status: 402 };
      },
    }),
    /No paid fallback/,
  );
  assert.equal(calls, 1);
});

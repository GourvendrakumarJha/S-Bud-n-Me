import test from "node:test";
import assert from "node:assert/strict";
import {
  discoverProviderModels,
  DISCOVERABLE_PROVIDERS,
} from "../provider-discovery.mjs";
import {
  providerModel,
  nativeModel,
  getModel,
  isSupportedModel,
} from "../src/ai-models.js";
import { requestTutor } from "../ai.mjs";

test("native dynamic IDs never choose an endpoint, unknown provider or paid OpenRouter route", () => {
  const model = providerModel("groq", "org/current-model");
  assert.equal(model.id, "native:groq:org/current-model");
  assert.equal(getModel(model.id).model, "org/current-model");
  assert.ok(isSupportedModel(model.id));
  for (const id of [
    "native:evil:model",
    "native:openrouter:paid/model",
    "native:groq:model?key=x",
    "native:google:model#fragment",
    "native:custom:model",
    "native:openai:bad\nheader",
    "native:groq:" + "x".repeat(161),
  ])
    assert.equal(nativeModel(id), null);
  assert.equal(providerModel("google", "gemini-2.5-flash").id, "gemini-flash");
});

test("authenticated discovery uses only fixed hosts and provider-specific headers", async () => {
  for (const provider of DISCOVERABLE_PROVIDERS) {
    const { models, warning } = await discoverProviderModels({
      provider,
      apiKey: "fake-discovery-key",
      fetchImpl: async (url, init) => {
        assert.equal(new URL(url).protocol, "https:");
        assert.ok(!url.includes("fake-discovery-key"));
        assert.equal(init.redirect, "error");
        if (provider === "google")
          assert.equal(init.headers["x-goog-api-key"], "fake-discovery-key");
        else if (provider === "anthropic")
          assert.equal(init.headers["x-api-key"], "fake-discovery-key");
        else
          assert.equal(init.headers.Authorization, "Bearer fake-discovery-key");
        return new Response(
          JSON.stringify(
            provider === "google"
              ? {
                  models: [
                    {
                      name: "models/gemini-current",
                      supportedGenerationMethods: ["generateContent"],
                    },
                    {
                      name: "models/embedding",
                      supportedGenerationMethods: ["embedContent"],
                    },
                  ],
                }
              : {
                  data: [
                    {
                      id:
                        provider === "openai"
                          ? "gpt-current"
                          : "org/current-model",
                    },
                    { id: "whisper-large" },
                    { id: "text-embedding" },
                    { id: "deactivated", active: false },
                  ],
                },
          ),
        );
      },
    });
    assert.equal(models.length, 1);
    assert.equal(models[0].provider, provider);
    assert.match(warning, /not inference-verified/);
  }
});

test("discovery rejects malformed lists and sanitizes failures without persisting or echoing credentials", async () => {
  await assert.rejects(
    discoverProviderModels({ provider: "custom", apiKey: "fake-secret" }),
    /not supported/,
  );
  await assert.rejects(
    discoverProviderModels({ provider: "openai" }),
    /Connect/,
  );
  for (const response of [
    new Response("{}"),
    new Response("not json"),
    new Response("x".repeat(2000001)),
  ])
    await assert.rejects(
      discoverProviderModels({
        provider: "openai",
        apiKey: "fake-secret",
        fetchImpl: async () => response,
      }),
    );
  await assert.rejects(
    discoverProviderModels({
      provider: "openai",
      apiKey: "fake-secret",
      fetchImpl: async () =>
        new Response("fake-secret private provider message", { status: 401 }),
    }),
    (e) => /denied/.test(e.message) && !e.message.includes("fake-secret"),
  );
});

test("new OpenAI reasoning models use completion-token limits and expose safe numeric usage", async () => {
  let result;
  await requestTutor({
    modelId: "native:openai:gpt-5-mini",
    apiKey: "fake-key",
    context: "",
    messages: [{ role: "user", content: "Hello" }],
    onResult: (v) => {
      result = v;
    },
    fetchImpl: async (url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(url, "https://api.openai.com/v1/chat/completions");
      assert.equal(body.model, "gpt-5-mini");
      assert.equal(body.max_completion_tokens, 4096);
      assert.equal(body.max_tokens, undefined);
      assert.equal(body.temperature, undefined);
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: "Hello." }, finish_reason: "stop" }],
          usage: {
            prompt_tokens: 11,
            completion_tokens: 4,
            private: "ignored",
          },
        }),
      );
    },
  });
  assert.deepEqual(result.usage, { inputTokens: 11, outputTokens: 4 });
  assert.equal(result.finishReason, "stop");
});

test("native Gemini generations do not force unsupported thinking parameters on older models", async () => {
  await requestTutor({
    modelId: "native:google:gemini-2.0-flash",
    apiKey: "fake-key",
    context: "",
    messages: [{ role: "user", content: "Hello" }],
    fetchImpl: async (_, init) => {
      assert.equal(
        JSON.parse(init.body).generationConfig.thinkingConfig,
        undefined,
      );
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Hello." }] } }],
        }),
      );
    },
  });
});

test("cancellation reaches the provider adapter and does not trigger a fallback request", async () => {
  const controller = new AbortController();
  const request = requestTutor({
    modelId: "openai-mini",
    apiKey: "fake-key",
    context: "",
    messages: [{ role: "user", content: "Hello" }],
    signal: controller.signal,
    fetchImpl: async (_, init) =>
      new Promise((_, reject) =>
        init.signal.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        ),
      ),
  });
  controller.abort();
  await assert.rejects(request, (e) => e.code === "cancelled");
});

test("Gemini 2.5 Pro keeps its minimum thinking budget rather than disabling it", async () => {
  await requestTutor({
    modelId: "native:google:gemini-2.5-pro",
    apiKey: "fake-key",
    context: "",
    messages: [{ role: "user", content: "Hello" }],
    fetchImpl: async (_, init) => {
      assert.equal(
        JSON.parse(init.body).generationConfig.thinkingConfig.thinkingBudget,
        128,
      );
      return new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "Hello." }] } }],
        }),
      );
    },
  });
});

import {
  discoverProviderModels,
  DISCOVERABLE_PROVIDERS,
} from "./provider-discovery.mjs";
import { createFreeModelDiscovery } from "./free-models.mjs";
import {
  getModel,
  isSupportedModel,
  validateCloudflareAccountId,
} from "./src/ai-models.js";
import { connectionCredential } from "./credentials.mjs";
import { validateCustomProvider } from "./custom-provider.mjs";
import express from "express";
import { createSessionStore } from "./session-store.mjs";
import { requestTutor, MODEL_CATALOG, PROVIDER_ENV } from "./ai.mjs";

const app = express();
app.disable("x-powered-by");
// Apply to successful and failed API requests, including JSON parser errors.
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.json({ limit: "1mb" }));
const sessions = createSessionStore();
const requests = new Map();
const discoverFreeModels = createFreeModelDiscovery();
function limit(req, res, kind, count) {
  const now = Date.now();
  for (const [key, v] of requests)
    if (now - v.start > 60000) requests.delete(key);
  const key = `${kind}:${req.ip}`;
  const usage = requests.get(key) || { start: now, count: 0 };
  if (usage.count >= count) {
    res.set(
      "Retry-After",
      String(Math.max(1, Math.ceil((60000 - (now - usage.start)) / 1000))),
    );
    res
      .status(429)
      .json({ error: "A little breather. Please try again in a minute." });
    return false;
  }
  requests.set(key, { ...usage, count: usage.count + 1 });
  return true;
}
function status(req, suppliedSession) {
  const session = suppliedSession || sessions.read(req).session;
  const models = MODEL_CATALOG.map((model) => ({
    ...model,
    ...(model.provider === "custom" && session?.custom
      ? { model: session.custom.model, name: session.custom.model }
      : {}),
    available: Boolean(
      (session?.keys[model.provider] ||
        process.env[PROVIDER_ENV[model.provider]]) &&
      (model.provider !== "cloudflare" ||
        session?.cloudflareAccountId ||
        /^[a-fA-F0-9]{32}$/.test(process.env.CLOUDFLARE_ACCOUNT_ID || "")),
    ),
    sessionKey: Boolean(session?.keys[model.provider]),
    verifiedAt:
      session?.verified?.[model.provider] &&
      session.verified[model.provider].model ===
        (model.provider === "custom" ? session.custom?.model : model.model)
        ? session.verified[model.provider].at
        : null,
  }));
  return {
    aiAvailable: models.some((m) => m.available),
    models,
    sessionExpires: session?.expires || null,
    sessionStorage: sessions.mode,
    remembered: session?.remember === true,
    verified: Object.fromEntries(
      Object.entries(session?.verified || {}).map(([provider, result]) => [
        provider,
        { model: result.model, at: result.at },
      ]),
    ),
    discoveryProviders: DISCOVERABLE_PROVIDERS,
  };
}
app.get("/api/status", (req, res) => {
  res.set("Cache-Control", "no-store").json(status(req));
});
app.get("/api/free-models", async (req, res) => {
  if (!limit(req, res, "catalog", 30)) return;
  res.json(await discoverFreeModels());
});
app.post("/api/connections", async (req, res) => {
  if (!limit(req, res, "connect", 5)) return;
  if (req.headers["x-sbud-client"] !== "web")
    return res
      .status(400)
      .json({ error: "Please connect from the app’s AI settings." });
  const {
    provider,
    baseUrl,
    model: customModel,
    format,
    authType,
    modelId,
    accountId,
    remember,
  } = req.body || {};
  if (remember !== undefined && typeof remember !== "boolean")
    return res
      .status(400)
      .json({ error: "Choose a valid remember-connection setting." });
  if (remember === true && sessions.mode !== "encrypted-cookie")
    return res.status(400).json({
      error:
        "Persistent connections require server-side session encryption. Disable Remember for a temporary connection.",
    });
  let credential;
  try {
    credential = connectionCredential(req.body || {});
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
  const model =
    modelId === undefined
      ? MODEL_CATALOG.find((m) => m.provider === provider)
      : isSupportedModel(modelId)
        ? getModel(modelId)
        : null;
  if (!model || model.provider !== provider)
    return res
      .status(400)
      .json({ error: "Choose a model from the selected provider." });
  let cloudflareAccountId;
  if (provider === "cloudflare") {
    try {
      cloudflareAccountId = validateCloudflareAccountId(accountId);
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  }
  if (!sessions.available)
    return res.status(503).json({
      error:
        "Configure SESSION_ENCRYPTION_KEY on this server to enable secure session keys, or use server-managed provider keys.",
    });
  let custom;
  if (provider === "custom") {
    try {
      custom = validateCustomProvider({
        baseUrl,
        model: customModel,
        format,
        authType,
      });
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  }
  try {
    await requestTutor({
      modelId: model.id,
      tutorId: "bud",
      topic: "Connection check",
      // Reasoning consumes the same output budget as visible text. A 64/256
      // token probe can succeed upstream yet return no answer at all.
      maxTokens:
        provider === "google"
          ? 2048
          : /gpt-oss|deepseek-r1|qwen3|nemotron/i.test(
                custom?.model || model.model,
              ) || provider === "openrouter"
            ? 4096
            : 128,
      context: "No study material. This is a connection test.",
      messages: [{ role: "user", content: "Reply with just: Connected." }],
      apiKey: credential,
      cloudflareAccountId,
      custom,
    });
    const previous = sessions.read(req).session;
    const { session } = sessions.save(
      req,
      res,
      { ...previous?.keys, [provider]: credential },
      custom || previous?.custom,
      {
        cloudflareAccountId:
          cloudflareAccountId || previous?.cloudflareAccountId,
        remember: remember ?? previous?.remember ?? false,
        verified: {
          ...previous?.verified,
          [provider]: { model: custom?.model || model.model, at: Date.now() },
        },
      },
    );
    res.json(status(req, session));
  } catch (error) {
    res.status(502).json({ error: error.message });
  }
});
app.delete("/api/connections", (req, res) => {
  if (req.headers["x-sbud-client"] !== "web")
    return res.status(400).json({ error: "Use AI settings to disconnect." });
  const provider = req.query.provider;
  if (provider !== undefined) {
    if (
      typeof provider !== "string" ||
      ![...Object.keys(PROVIDER_ENV), "custom"].includes(provider)
    )
      return res
        .status(400)
        .json({ error: "Choose a supported provider to disconnect." });
    const previous = sessions.read(req).session;
    if (previous) {
      const keys = { ...previous.keys },
        verified = { ...previous.verified };
      delete keys[provider];
      delete verified[provider];
      if (Object.keys(keys).length) {
        try {
          const { session } = sessions.save(
            req,
            res,
            keys,
            provider === "custom" ? undefined : previous.custom,
            {
              remember: previous.remember === true,
              cloudflareAccountId:
                provider === "cloudflare"
                  ? undefined
                  : previous.cloudflareAccountId,
              verified,
            },
          );
          return res.json(status(req, session));
        } catch (e) {
          return res.status(400).json({ error: e.message });
        }
      }
    }
  }
  sessions.clear(req, res);
  res.json(status({ ...req, headers: { ...req.headers, cookie: "" } }));
});
// Discover with an entered credential before saving, or an existing connection.
app.post("/api/models/discover", async (req, res) => {
  if (req.headers["x-sbud-client"] !== "web")
    return res
      .status(400)
      .json({ error: "Use AI settings to discover models." });
  if (!limit(req, res, "account-models", 10)) return;
  const { provider } = req.body || {};
  if (!DISCOVERABLE_PROVIDERS.includes(provider))
    return res
      .status(400)
      .json({
        error:
          "Account discovery is not supported for this provider. Use a preset or exact model ID.",
      });
  let apiKey;
  try {
    apiKey = req.body.apiKey
      ? connectionCredential(req.body)
      : sessions.read(req).session?.keys[provider] ||
        process.env[PROVIDER_ENV[provider]];
    res.json(await discoverProviderModels({ provider, apiKey }));
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});
app.post("/api/models/test", async (req, res) => {
  if (req.headers["x-sbud-client"] !== "web")
    return res.status(400).json({ error: "Use AI settings to test models." });
  if (!limit(req, res, "test-model", 8)) return;
  const { modelId } = req.body || {};
  if (!isSupportedModel(modelId))
    return res.status(400).json({ error: "Choose a supported model." });
  const model = getModel(modelId),
    previous = sessions.read(req).session;
  const apiKey =
    previous?.keys[model.provider] || process.env[PROVIDER_ENV[model.provider]];
  if (!apiKey)
    return res
      .status(503)
      .json({ error: "Connect this provider before testing a model." });
  const started = Date.now();
  let result;
  try {
    const reply = await requestTutor({
      modelId,
      tutorId: "bud",
      context: "Connection test only.",
      messages: [{ role: "user", content: "Reply with a short hello." }],
      apiKey,
      custom: previous?.custom,
      cloudflareAccountId:
        previous?.cloudflareAccountId || process.env.CLOUDFLARE_ACCOUNT_ID,
      onResult: (data) => {
        result = data;
      },
    });
    let session = previous;
    if (previous?.keys[model.provider])
      ({ session } = sessions.save(req, res, previous.keys, previous.custom, {
        remember: previous.remember === true,
        cloudflareAccountId: previous.cloudflareAccountId,
        verified: {
          ...previous.verified,
          [model.provider]: {
            model:
              model.provider === "custom" ? previous.custom.model : model.model,
            at: Date.now(),
          },
        },
      }));
    res.json({
      ...status(req, session),
      testedModelId: modelId,
      testedAt: Date.now(),
      latencyMs: Date.now() - started,
      reply: reply.slice(0, 500),
      usage: result?.usage || {},
    });
  } catch (e) {
    res.status(502).json({ error: e.message, testedModelId: modelId });
  }
});
app.post("/api/chat", async (req, res) => {
  if (!limit(req, res, "chat", 15)) return;
  const {
    messages,
    context,
    topic,
    tutorId = "bud",
    modelId = "openai-mini",
    sourceOnly = false,
  } = req.body || {};
  if (
    typeof sourceOnly !== "boolean" ||
    (sourceOnly && (typeof context !== "string" || !context.trim())) ||
    !isSupportedModel(modelId) ||
    !Array.isArray(messages) ||
    !messages.length ||
    messages.length > 24 ||
    typeof context !== "string" ||
    context.length > 50000 ||
    messages.some(
      (m) =>
        !m ||
        !["user", "assistant"].includes(m.role) ||
        typeof m.content !== "string" ||
        m.content.length > 6000,
    )
  )
    return res
      .status(400)
      .json({ error: "Choose a supported model and send a shorter question." });
  const model = getModel(modelId);
  const { session } = sessions.read(req);
  const apiKey =
    session?.keys[model.provider] || process.env[PROVIDER_ENV[model.provider]];
  if (!apiKey)
    return res.status(503).json({
      error: `${model.company} is not connected. Open AI settings to connect a key, or switch to local mode.`,
    });
  const controller = new AbortController();
  const cancel = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.on("close", cancel);
  const started = Date.now();
  let result;
  try {
    const reply = await requestTutor({
      signal: controller.signal,
      onResult: (data) => {
        result = data;
      },
      modelId,
      tutorId,
      messages,
      context,
      topic,
      apiKey,
      sourceOnly,
      cloudflareAccountId:
        session?.cloudflareAccountId || process.env.CLOUDFLARE_ACCOUNT_ID,
      custom: session?.custom,
    });
    res.set("Cache-Control", "no-store").json({
      reply,
      model:
        session?.custom && model.provider === "custom"
          ? session.custom.model
          : model.name,
      tutorId,
      latencyMs: Date.now() - started,
      usage: result?.usage || {},
      finishReason: result?.finishReason,
    });
  } catch (error) {
    if (!controller.signal.aborted)
      res.status(502).json({ error: error.message });
  } finally {
    res.off("close", cancel);
  }
});

app.use("/api", (_req, res) =>
  res.status(404).json({ error: "API route not found." }),
);
app.use((error, _req, res, _next) =>
  res.status(error.status === 413 ? 413 : 400).json({
    error:
      error.status === 413
        ? "That request is too large. Try a shorter question."
        : "We could not read that request.",
  }),
);

export default app;

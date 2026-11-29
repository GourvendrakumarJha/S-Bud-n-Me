import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { requestTutor, MODEL_CATALOG, PROVIDER_ENV } from "./ai.mjs";

const app = express();
const root = path.dirname(fileURLToPath(import.meta.url));
app.disable("x-powered-by");
// Apply to successful and failed API requests, including JSON parser errors.
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.json({ limit: "1mb" }));
const sessions = new Map();
const requests = new Map();
const SESSION_AGE = 4 * 60 * 60 * 1000;
function sessionFor(req) {
  for (const [id, s] of sessions) {
    if (s.expires < Date.now()) {
      clearTimeout(s.timer);
      sessions.delete(id);
    }
  }
  const id = req.headers.cookie
    ?.split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith("sbud_session="))
    ?.slice(13);
  return { id, session: sessions.get(id) };
}
function limit(req, res, kind, count) {
  const now = Date.now();
  for (const [key, v] of requests)
    if (now - v.start > 60000) requests.delete(key);
  const key = `${kind}:${req.ip}`;
  const usage = requests.get(key) || { start: now, count: 0 };
  if (usage.count >= count) {
    res
      .status(429)
      .json({ error: "A little breather. Please try again in a minute." });
    return false;
  }
  requests.set(key, { ...usage, count: usage.count + 1 });
  return true;
}
function status(req) {
  const { session } = sessionFor(req);
  const models = MODEL_CATALOG.map((model) => ({
    ...model,
    available: Boolean(
      session?.keys[model.provider] ||
      process.env[PROVIDER_ENV[model.provider]],
    ),
    sessionKey: Boolean(session?.keys[model.provider]),
  }));
  return {
    aiAvailable: models.some((m) => m.available),
    models,
    sessionExpires: session?.expires || null,
  };
}
app.get("/api/status", (req, res) => {
  res.set("Cache-Control", "no-store").json(status(req));
});
app.post("/api/connections", async (req, res) => {
  if (!limit(req, res, "connect", 5)) return;
  if (req.headers["x-sbud-client"] !== "web")
    return res
      .status(400)
      .json({ error: "Please connect from the app’s AI settings." });
  const { provider, apiKey } = req.body || {};
  if (
    !Object.hasOwn(PROVIDER_ENV, provider) ||
    typeof apiKey !== "string" ||
    apiKey.trim().length < 16 ||
    apiKey.length > 500 ||
    /[\r\n]/.test(apiKey)
  )
    return res
      .status(400)
      .json({ error: "Choose a provider and enter a valid API key." });
  try {
    const model = MODEL_CATALOG.find((m) => m.provider === provider);
    await requestTutor({
      modelId: model.id,
      tutorId: "bud",
      topic: "Connection check",
      maxTokens: 16,
      context: "No study material. This is a connection test.",
      messages: [{ role: "user", content: "Reply with just: Connected." }],
      apiKey: apiKey.trim(),
    });
    let { id, session } = sessionFor(req);
    if (!session) {
      if (sessions.size >= 1000)
        return res
          .status(503)
          .json({ error: "Connection capacity reached. Try again later." });
      id = randomBytes(32).toString("hex");
      session = { keys: {}, expires: Date.now() + SESSION_AGE };
    }
    session.keys[provider] = apiKey.trim();
    session.expires = Date.now() + SESSION_AGE;
    clearTimeout(session.timer);
    session.timer = setTimeout(() => sessions.delete(id), SESSION_AGE);
    session.timer.unref();
    sessions.set(id, session);
    const secure = req.secure || req.headers["x-forwarded-proto"] === "https";
    res.cookie("sbud_session", id, {
      httpOnly: true,
      sameSite: "strict",
      secure,
      maxAge: SESSION_AGE,
      path: "/api",
    });
    res.set("Cache-Control", "no-store").json(
      status({
        ...req,
        headers: { ...req.headers, cookie: `sbud_session=${id}` },
      }),
    );
  } catch (error) {
    res.status(502).json({ error: error.message });
  }
});
app.delete("/api/connections", (req, res) => {
  if (req.headers["x-sbud-client"] !== "web")
    return res.status(400).json({ error: "Use AI settings to disconnect." });
  const { id, session } = sessionFor(req);
  if (id) {
    clearTimeout(session?.timer);
    sessions.delete(id);
  }
  res.clearCookie("sbud_session", {
    path: "/api",
    httpOnly: true,
    sameSite: "strict",
  });
  res.json(status({ ...req, headers: { ...req.headers, cookie: "" } }));
});
app.post("/api/chat", async (req, res) => {
  if (!limit(req, res, "chat", 15)) return;
  const {
    messages,
    context,
    topic,
    tutorId = "bud",
    modelId = "openai-mini",
  } = req.body || {};
  if (
    !MODEL_CATALOG.some((m) => m.id === modelId) ||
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
  const model = MODEL_CATALOG.find((m) => m.id === modelId);
  const { session } = sessionFor(req);
  const apiKey =
    session?.keys[model.provider] || process.env[PROVIDER_ENV[model.provider]];
  if (!apiKey)
    return res.status(503).json({
      error: `${model.company} is not connected. Open AI settings to connect a key, or switch to local mode.`,
    });
  try {
    const reply = await requestTutor({
      modelId,
      tutorId,
      messages,
      context,
      topic,
      apiKey,
    });
    res
      .set("Cache-Control", "no-store")
      .json({ reply, model: model.name, tutorId });
  } catch (error) {
    res.status(502).json({ error: error.message });
  }
});

app.use("/api", (_req, res) =>
  res.status(404).json({ error: "API route not found." }),
);
if (process.env.NODE_ENV === "production") {
  app.use(
    express.static(path.join(root, "dist"), {
      setHeaders(res, file) {
        if (file.endsWith("sw.js") || file.endsWith("index.html"))
          res.set("Cache-Control", "no-cache");
      },
    }),
  );
  app.get("/{*path}", (_req, res) =>
    res.sendFile(path.join(root, "dist", "index.html")),
  );
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true, allowedHosts: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
app.use((error, _req, res, _next) =>
  res.status(error.status === 413 ? 413 : 400).json({
    error:
      error.status === 413
        ? "That request is too large. Try a shorter question."
        : "We could not read that request.",
  }),
);
const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () =>
  console.log(`S-Bud is ready on http://0.0.0.0:${port}`),
);

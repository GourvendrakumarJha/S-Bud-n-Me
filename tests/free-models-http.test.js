import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";

const mock = `
globalThis.fetch = async (url, init) => {
  if (url === 'https://openrouter.ai/api/v1/models') return new Response(JSON.stringify({ data: [
    { id: 'org/discovered:free', name: 'Discovered model', pricing: { prompt: '0', completion: '0' }, architecture: { input_modalities: ['text'], output_modalities: ['text'] } },
    { id: 'org/paid', pricing: { prompt: '1', completion: '1' } }
  ] }));
  const body = JSON.parse(init.body);
  if (init.body.includes('fake-') || !init.headers.Authorization?.startsWith('Bearer fake-')) throw new Error('Credential handling failed');
  if (url === 'https://openrouter.ai/api/v1/chat/completions') {
    if (!['openrouter/free', 'org/discovered:free'].includes(body.model) || body.provider.max_price.prompt !== 0 || body.provider.max_price.completion !== 0 || body.models) throw new Error('Paid model escape');
  } else if (url === 'https://api.cloudflare.com/client/v4/accounts/${"b".repeat(32)}/ai/v1/chat/completions') {
    if (!body.model.startsWith('@cf/')) throw new Error('Wrong Cloudflare model');
  } else if (!['https://api.groq.com/openai/v1/chat/completions', 'https://api.cohere.ai/compatibility/v1/chat/completions', 'https://api.cerebras.ai/v1/chat/completions'].includes(url)) throw new Error('Unexpected endpoint');
  const text = 'The trays are kept beside the north window.';
  const reply = init.body.includes('STRICT FILE-ONLY MODE') ? JSON.stringify({ excerpts: [text] }) : 'Provider connected successfully.';
  return new Response(JSON.stringify({ choices: [{ message: { content: reply } }] }));
};`;

test("free-provider HTTP routes discover models, verify exact selections, save safe config and keep strict grounding", async (t) => {
  const child = spawn(
    process.execPath,
    [
      "--import",
      `data:text/javascript,${encodeURIComponent(mock)}`,
      "server.mjs",
    ],
    {
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: "3112",
        SESSION_ENCRYPTION_KEY: randomBytes(32).toString("base64url"),
        OPENAI_API_KEY: "",
        ANTHROPIC_API_KEY: "",
        GEMINI_API_KEY: "",
        NVIDIA_API_KEY: "",
        OPENROUTER_API_KEY: "",
        GROQ_API_KEY: "",
        CLOUDFLARE_API_TOKEN: "",
        CLOUDFLARE_ACCOUNT_ID: "",
        COHERE_API_KEY: "fake-cohere-managed-key",
        CEREBRAS_API_KEY: "fake-cerebras-managed-key",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  t.after(() => child.kill("SIGTERM"));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("API did not start")),
      10000,
    );
    child.stdout.on("data", (data) => {
      if (data.toString().includes("S-Bud is ready")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("exit", (code) => {
      if (code) {
        clearTimeout(timer);
        reject(new Error(`API exited: ${code}`));
      }
    });
  });
  const root = "http://127.0.0.1:3112";
  let cookie = "";
  const post = (path, body) =>
    fetch(root + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-sbud-client": "web",
        Cookie: cookie,
      },
      body: JSON.stringify(body),
    });
  const discovery = await fetch(root + "/api/free-models");
  assert.equal(discovery.headers.get("cache-control"), "no-store");
  assert.deepEqual(
    (await discovery.json()).models.map((m) => m.id),
    ["openrouter:org/discovered:free"],
  );
  assert.equal(
    (
      await post("/api/connections", {
        provider: "openrouter",
        modelId: "openai-mini",
        apiKey: "fake-invalid-test-key",
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await post("/api/connections", {
        provider: "cloudflare",
        accountId: "../evil",
        apiKey: "fake-invalid-test-key",
      })
    ).status,
    400,
  );
  for (const [provider, modelId] of [
    ["openrouter", "openrouter:org/discovered:free"],
    ["groq", "groq-oss-120b"],
    ["cloudflare", "cf-qwen"],
  ]) {
    const connected = await post("/api/connections", {
      provider,
      modelId,
      apiKey: `fake-${provider}-session-key`,
      accountId: "b".repeat(32),
    });
    const data = await connected.json();
    assert.equal(connected.status, 200, JSON.stringify(data));
    cookie = connected.headers.get("set-cookie").split(";")[0];
    assert.ok(!cookie.includes("fake-"));
    assert.ok(
      data.models
        .filter((m) => m.provider === provider)
        .every((m) => m.available && m.sessionKey),
    );
    assert.ok(!JSON.stringify(data).includes("fake-"));
    const reply = await post("/api/chat", {
      modelId,
      accountId: "c".repeat(32),
      sourceOnly: true,
      context: "The trays are kept beside the north window.",
      messages: [{ role: "user", content: "Where are trays kept?" }],
    });
    assert.equal(reply.status, 200);
    assert.match((await reply.json()).reply, /\[Teaching file\]/);
  }
  for (const modelId of ["cohere-command-a", "cerebras-oss"]) {
    const reply = await post("/api/chat", {
      modelId,
      context: "A lesson.",
      messages: [{ role: "user", content: "Hello" }],
    });
    assert.equal(reply.status, 200);
  }
  const paid = await post("/api/chat", {
    modelId: "openrouter:org/paid",
    context: "A lesson.",
    messages: [{ role: "user", content: "Hello" }],
  });
  assert.equal(paid.status, 400);
  const disconnected = await fetch(root + "/api/connections", {
    method: "DELETE",
    headers: { "x-sbud-client": "web", Cookie: cookie },
  });
  const final = await disconnected.json();
  assert.ok(
    final.models
      .filter((m) => ["openrouter", "groq", "cloudflare"].includes(m.provider))
      .every((m) => !m.available && !m.sessionKey),
  );
  assert.ok(
    final.models
      .filter((m) => m.provider === "cohere")
      .every((m) => m.available),
  );
});

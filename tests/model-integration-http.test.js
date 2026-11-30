import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";

const mock = `
globalThis.fetch = async (url, init = {}) => {
  if (url === 'https://api.groq.com/openai/v1/models') {
    if (init.headers.Authorization !== 'Bearer fake-groq-integration-key') return new Response('{}', {status: 401});
    return new Response(JSON.stringify({ data: [{ id: 'org/current-chat' }, { id: 'whisper-large' }] }));
  }
  const body = JSON.parse(init.body);
  if (url === 'https://api.groq.com/openai/v1/chat/completions' && body.model === 'org/current-chat' && init.headers.Authorization === 'Bearer fake-groq-integration-key') return new Response(JSON.stringify({ choices: [{ message: { content: 'Exact discovered model answer.' }, finish_reason: 'stop' }], usage: { prompt_tokens: 8, completion_tokens: 6 } }));
  if (url === 'https://api.openai.com/v1/chat/completions') return new Response(JSON.stringify({ choices: [{ message: { content: 'Other provider answer.' } }] }));
  return new Response('private vendor data', {status: 404});
};`;

test("real discovery, connect, per-model test, chat telemetry and selective disconnect routes are integrated", async (t) => {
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
        GROQ_API_KEY: "",
        GEMINI_API_KEY: "",
        ANTHROPIC_API_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  t.after(() => child.kill("SIGTERM"));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Server not ready")),
      10000,
    );
    child.stdout.on("data", (data) => {
      if (data.toString().includes("S-Bud is ready")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
  });
  let cookie = "";
  async function send(path, body, method = "POST") {
    const res = await fetch("http://127.0.0.1:3112" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "x-sbud-client": "web",
        Cookie: cookie,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    assert.equal(res.headers.get("cache-control"), "no-store");
    return { response: res, data: await res.json() };
  }
  const discovered = await send("/api/models/discover", {
    provider: "groq",
    apiKey: "fake-groq-integration-key",
    baseUrl: "https://attacker.invalid",
  });
  assert.equal(discovered.response.status, 200);
  assert.equal(discovered.data.models.length, 1);
  const modelId = discovered.data.models[0].id;
  assert.equal(modelId, "native:groq:org/current-chat");
  assert.equal(cookie, ""); // discovery does not save a credential
  const connection = await send("/api/connections", {
    provider: "groq",
    modelId,
    apiKey: "fake-groq-integration-key",
    remember: true,
  });
  assert.equal(connection.response.status, 200);
  assert.equal(connection.data.verified.groq.model, "org/current-chat");
  assert.ok(
    !JSON.stringify(connection.data).includes("fake-groq-integration-key"),
  );
  const check = await send("/api/models/test", { modelId });
  assert.equal(check.response.status, 200);
  assert.equal(check.data.testedModelId, modelId);
  assert.ok(check.data.testedAt > 0);
  assert.equal(check.data.reply, "Exact discovered model answer.");
  assert.deepEqual(check.data.usage, { inputTokens: 8, outputTokens: 6 });
  assert.ok(Number.isFinite(check.data.latencyMs));
  const failed = await send("/api/models/test", {
    modelId: "native:groq:no-such-model",
  });
  assert.equal(failed.response.status, 502);
  assert.ok(!JSON.stringify(failed.data).includes("private vendor data"));
  const chat = await send("/api/chat", {
    modelId,
    messages: [{ role: "user", content: "Explain." }],
    context: "Source data.",
  });
  assert.equal(chat.response.status, 200);
  assert.equal(chat.data.reply, "Exact discovered model answer.");
  assert.equal(chat.data.usage.outputTokens, 6);
  assert.equal(chat.data.finishReason, "stop");
  const secondConnection = await send("/api/connections", {
    provider: "openai",
    apiKey: "fake-openai-integration-key",
  });
  assert.equal(
    secondConnection.response.status,
    200,
    JSON.stringify(secondConnection.data),
  );
  const removed = await send("/api/connections?provider=groq", null, "DELETE");
  assert.equal(removed.response.status, 200);
  assert.equal(
    removed.data.models.find((m) => m.provider === "groq").sessionKey,
    false,
  );
  assert.equal(
    removed.data.models.find((m) => m.provider === "openai").sessionKey,
    true,
  );
  assert.equal(removed.data.verified.groq, undefined);
  assert.equal(removed.data.remembered, true);
  const unsupported = await send("/api/models/discover", {
    provider: "custom",
    baseUrl: "https://127.0.0.1",
  });
  assert.equal(unsupported.response.status, 400);
  const denied = await send("/api/models/discover", {
    provider: "groq",
    apiKey: "incorrect-key-12345",
  });
  assert.equal(denied.response.status, 502);
  assert.match(denied.data.error, /denied/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";

const networkMock = `
import https from 'node:https';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  if (url !== 'https://integrate.api.nvidia.com/v1/chat/completions' || !['Bearer fake-managed-nvidia-key', 'Bearer fake-session-nvidia-key'].includes(init.headers.Authorization) || body.model !== 'meta/llama-3.3-70b-instruct') throw new Error('Invalid NVIDIA request');
  return new Response(JSON.stringify({ choices: [{ message: { content: 'NVIDIA HTTP answer' } }] }));
};
https.request = (url, init, callback) => {
  const req = new EventEmitter();
  req.end = text => {
    const body = JSON.parse(text);
    let data;
    if (text.includes('fake-custom-secret') || typeof init.lookup !== 'function' || init.agent !== false) throw new Error('Credential leak or unsafe transport');
    if (url === 'https://api.provider.com/v1/messages' && init.headers['x-api-key'] === 'fake-custom-secret' && body.model === 'org/model' && body.system && body.messages) {
      data = { content: [{ type: 'text', text: 'Messages HTTP answer' }] };
    } else if (url === 'https://api.provider.com/v1beta/models/test-model:generateContent' && (init.headers['x-goog-api-key'] === 'fake-custom-secret' || init.headers.Authorization === 'Bearer fake-custom-secret') && body.systemInstruction && body.contents) {
      data = { candidates: [{ content: { parts: [{ text: 'GenerateContent HTTP answer' }] } }] };
    } else { queueMicrotask(() => req.emit('error', new Error('Wrong custom format'))); return; }
    queueMicrotask(() => { const res = new PassThrough(); res.statusCode = 200; callback(res); res.end(JSON.stringify(data)); });
  };
  return req;
};
`;

test("NVIDIA sessions and non-OpenAI custom protocols connect, survive cookies, chat and disconnect", async (t) => {
  const child = spawn(
    process.execPath,
    [
      "--import",
      `data:text/javascript,${encodeURIComponent(networkMock)}`,
      "server.mjs",
    ],
    {
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: "3110",
        SESSION_ENCRYPTION_KEY: randomBytes(32).toString("base64url"),
        NVIDIA_API_KEY: "fake-managed-nvidia-key",
        OPENAI_API_KEY: "",
        ANTHROPIC_API_KEY: "",
        GEMINI_API_KEY: "",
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
  const root = "http://127.0.0.1:3110";
  let cookie = "";
  const status = async () =>
    (await fetch(`${root}/api/status`, { headers: { Cookie: cookie } })).json();
  async function connect(data) {
    const res = await fetch(`${root}/api/connections`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-sbud-client": "web",
        Cookie: cookie,
      },
      body: JSON.stringify(data),
    });
    assert.equal(res.status, 200, JSON.stringify(await res.clone().json()));
    cookie = res.headers.get("set-cookie").split(";")[0];
    assert.ok(!cookie.includes("fake-"));
  }
  async function chat(modelId) {
    const res = await fetch(`${root}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        modelId,
        context: "Plants need light.",
        messages: [{ role: "user", content: "Explain." }],
        custom: { format: "openai", baseUrl: "https://attacker.com" },
      }),
    });
    assert.equal(res.status, 200);
    return (await res.json()).reply;
  }
  assert.equal(
    (await status()).models.find((m) => m.provider === "nvidia").available,
    true,
  );
  assert.equal(await chat("nvidia-llama"), "NVIDIA HTTP answer");
  await connect({
    provider: "nvidia",
    apiKey: "fake-session-nvidia-key",
    remember: true,
  });
  assert.equal((await status()).remembered, true);
  assert.ok(
    (await status()).sessionExpires > Date.now() + 29 * 24 * 3600 * 1000,
  );
  assert.equal(
    (await status()).models.find((m) => m.provider === "nvidia").sessionKey,
    true,
  );
  assert.equal(await chat("nvidia-llama"), "NVIDIA HTTP answer");
  await connect({
    provider: "custom",
    format: "anthropic",
    baseUrl: "https://api.provider.com/v1",
    model: "org/model",
    apiKey: "fake-custom-secret",
  });
  assert.equal(await chat("custom"), "Messages HTTP answer");
  assert.equal((await status()).remembered, true); // adding a key preserves opt-in
  const invalidRemember = await fetch(`${root}/api/connections`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-sbud-client": "web" },
    body: JSON.stringify({
      provider: "nvidia",
      apiKey: "fake-session-nvidia-key",
      remember: "yes",
    }),
  });
  assert.equal(invalidRemember.status, 400);
  await connect({
    provider: "custom",
    format: "gemini",
    baseUrl: "https://api.provider.com/v1beta",
    model: "test-model",
    apiKey: "fake-custom-secret",
  });
  assert.equal(await chat("custom"), "GenerateContent HTTP answer");
  await connect({
    provider: "custom",
    format: "gemini",
    authType: "bearer-token",
    baseUrl: "https://api.provider.com/v1beta",
    model: "test-model",
    accessToken: "Bearer fake-custom-secret",
  });
  assert.equal(await chat("custom"), "GenerateContent HTTP answer");
  const disconnect = await fetch(`${root}/api/connections`, {
    method: "DELETE",
    headers: { "x-sbud-client": "web", Cookie: cookie },
  });
  const final = await disconnect.json();
  assert.equal(
    final.models.find((m) => m.provider === "custom").available,
    false,
  );
  assert.equal(
    final.models.find((m) => m.provider === "nvidia").sessionKey,
    false,
  );
  assert.equal(
    final.models.find((m) => m.provider === "nvidia").available,
    true,
  ); // server-managed key remains
  assert.ok(!JSON.stringify(final).includes("fake-"));
});

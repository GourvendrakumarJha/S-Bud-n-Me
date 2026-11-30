import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

// This fixture only replaces upstream provider responses in a separate test process.
// The actual Express routes, native adapter, cookie, and in-memory session run unchanged.
const providerMock = `globalThis.fetch = async (_url, init) => {
  if (init.body.includes('fake-session-key-only-for-tests')) throw new Error('Key leaked into model prompt');
  return new Response(JSON.stringify({ choices: [{ message: { content: 'Synthetic provider reply.' } }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
};`;

test("HTTP session verifies a key, binds it to an HttpOnly cookie, uses it and disconnects it", async (t) => {
  const child = spawn(
    process.execPath,
    [
      "--import",
      `data:text/javascript,${encodeURIComponent(providerMock)}`,
      "server.mjs",
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: "3107",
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
      () => reject(new Error("Test API did not start")),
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
        reject(new Error(`Test server exited: ${code}`));
      }
    });
  });
  const root = "http://127.0.0.1:3107";
  const connected = await fetch(`${root}/api/connections`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-sbud-client": "web" },
    body: JSON.stringify({
      provider: "openai",
      apiKey: "fake-session-key-only-for-tests",
    }),
  });
  assert.equal(connected.status, 200);
  const setCookie = connected.headers.get("set-cookie");
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  assert.match(setCookie, /Path=\/api/i);
  const cookie = setCookie.split(";")[0];
  const status = await connected.json();
  assert.equal(status.aiAvailable, true);
  assert.equal(status.models[0].sessionKey, true);
  assert.ok(!JSON.stringify(status).includes("fake-session-key"));
  const chat = await fetch(`${root}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: cookie },
    body: JSON.stringify({
      modelId: "openai-mini",
      tutorId: "blaze",
      context: "Plants use sunlight.",
      topic: "Photosynthesis",
      messages: [{ role: "user", content: "Explain this." }],
    }),
  });
  assert.equal(chat.status, 200);
  assert.equal((await chat.json()).reply, "Synthetic provider reply.");
  const disconnected = await fetch(`${root}/api/connections`, {
    method: "DELETE",
    headers: { "x-sbud-client": "web", Cookie: cookie },
  });
  assert.equal((await disconnected.json()).aiAvailable, false);
  const expired = await fetch(`${root}/api/status`, {
    headers: { Cookie: cookie },
  });
  assert.equal((await expired.json()).aiAvailable, false);
});

test("all API responses prevent caching, including errors and disconnects", async (t) => {
  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: "3108",
      OPENAI_API_KEY: "",
      ANTHROPIC_API_KEY: "",
      GEMINI_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => child.kill("SIGTERM"));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Test API did not start")),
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
        reject(new Error(`Test server exited: ${code}`));
      }
    });
  });
  const root = "http://127.0.0.1:3108";
  const responses = await Promise.all([
    fetch(`${root}/api/status`),
    fetch(`${root}/api/connections`, {
      method: "DELETE",
      headers: { "x-sbud-client": "web" },
    }),
    fetch(`${root}/api/missing`),
    fetch(`${root}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{malformed",
    }),
  ]);
  assert.deepEqual(
    responses.map((r) => r.status),
    [200, 200, 404, 400],
  );
  for (const response of responses) {
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    await response.json();
  }
});

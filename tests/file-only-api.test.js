import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const source =
  "The trays are kept beside the north window. Crystal gardens contain blue crystals in shallow trays.";
const mock = `globalThis.fetch = async (_url, init) => {
  const body = JSON.parse(init.body);
  const strict = body.messages[0].content.includes('STRICT FILE-ONLY MODE');
  const unsupported = body.messages.at(-1).content.includes('astronomy');
  const reply = strict && !unsupported ? JSON.stringify({ excerpts: ['The trays are kept beside the north window.'] }) : 'An unsupported outside explanation about astronomy.';
  return new Response(JSON.stringify({ choices: [{ message: { content: reply } }] }));
};`;

test("HTTP file-only flag reaches the adapter and unsupported output never reaches the learner", async (t) => {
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
        PORT: "3111",
        OPENAI_API_KEY: "fake-file-only-api-key",
        ANTHROPIC_API_KEY: "",
        GEMINI_API_KEY: "",
        NVIDIA_API_KEY: "",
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
  const chat = (data) =>
    fetch("http://127.0.0.1:3111/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        modelId: "openai-mini",
        context: source,
        messages: [{ role: "user", content: "Where are trays kept?" }],
        ...data,
      }),
    });
  const valid = await chat({ sourceOnly: true });
  assert.equal(valid.status, 200);
  assert.match((await valid.json()).reply, /north window/);
  const unsupported = await chat({
    sourceOnly: true,
    messages: [{ role: "user", content: "Teach astronomy" }],
  });
  const answer = (await unsupported.json()).reply;
  assert.match(answer, /won’t add outside facts/);
  assert.ok(!answer.includes("unsupported outside explanation"));
  assert.equal((await chat({ sourceOnly: true, context: "" })).status, 400);
  assert.equal((await chat({ sourceOnly: "true" })).status, 400);
  assert.equal((await chat({ sourceOnly: false })).status, 200);
});

import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { requestTutor, normalizeConversation } from "../ai.mjs";
import {
  createSessionStore,
  SESSION_AGE,
  REMEMBERED_SESSION_AGE,
} from "../session-store.mjs";
import { verifiedFileReply } from "../src/file-only.js";

const options = {
  modelId: "openai-mini",
  tutorId: "bud",
  context: "The trays are kept beside the north window.",
  messages: [
    { role: "assistant", content: "UI greeting" },
    { role: "user", content: "Where are the trays?" },
  ],
  apiKey: "fake-repair-provider-key",
};

test("all adapters drop UI-only greetings, merge turns and preserve the latest question under input limits", async () => {
  for (const modelId of [
    "openai-mini",
    "claude-sonnet",
    "gemini-flash",
    "groq-oss-20b",
    "openrouter-free",
  ]) {
    await requestTutor({
      ...options,
      modelId,
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(init.body);
        assert.ok(!init.body.includes("UI greeting"));
        assert.equal(
          (body.contents || body.messages)[
            body.messages?.[0]?.role === "system" ? 1 : 0
          ].role,
          "user",
        );
        return {
          ok: true,
          json: async () => ({
            choices: [{ message: { content: "An answer." } }],
            content: [{ type: "text", text: "An answer." }],
            candidates: [{ content: { parts: [{ text: "An answer." }] } }],
          }),
        };
      },
    });
  }
  const bounded = normalizeConversation(
    [
      { role: "assistant", content: "Greeting" },
      { role: "user", content: "old".repeat(1000) },
      { role: "assistant", content: "old answer" },
      { role: "user", content: "latest question" },
      { role: "user", content: "more detail" },
    ],
    100,
  );
  assert.equal(bounded[0].role, "user");
  assert.match(bounded.at(-1).content, /latest question/);
  assert.match(bounded.at(-1).content, /more detail/);
});

test("reasoning models get a usable output budget and small-tier inputs are bounded", async () => {
  await requestTutor({
    ...options,
    modelId: "groq-oss-120b",
    context: "Source material. ".repeat(4000),
    messages: [{ role: "user", content: "A".repeat(6000) }],
    fetchImpl: async (_url, init) => {
      const body = JSON.parse(init.body);
      assert.equal(body.max_tokens, 4096);
      assert.equal(body.temperature, undefined);
      assert.ok(body.messages[0].content.length < 10000);
      assert.ok(body.messages.at(-1).content.length <= 4000);
      return {
        ok: true,
        json: async () => ({
          choices: [
            {
              message: {
                content: [{ type: "text", text: "A supported text block." }],
              },
            },
          ],
        }),
      };
    },
  });
});

test("empty reasoning, safety blocks and unavailable models have specific actionable errors", async () => {
  await assert.rejects(
    requestTutor({
      ...options,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "" }, finish_reason: "length" }],
        }),
      }),
    }),
    /token budget/,
  );
  await assert.rejects(
    requestTutor({
      ...options,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({
          choices: [
            { message: { content: "" }, finish_reason: "content_filter" },
          ],
        }),
      }),
    }),
    /blocked/,
  );
  await assert.rejects(
    requestTutor({
      ...options,
      fetchImpl: async () => ({ ok: false, status: 404 }),
    }),
    /retired/,
  );
  const source = options.context;
  assert.match(
    verifiedFileReply(
      "Here is the answer: " + JSON.stringify({ excerpts: [source] }),
      source,
    ),
    /north window/,
  );
});

test("remembered connections survive a browser/server restart for 30 days, temporary ones expire after four hours", () => {
  let now = Date.now(),
    cookie,
    opts;
  const env = {
    VERCEL: "1",
    SESSION_ENCRYPTION_KEY: randomBytes(32).toString("base64url"),
  };
  const a = createSessionStore({ env, now: () => now });
  const response = {
    cookie: (name, value, options) => {
      cookie = `${name}=${value}`;
      opts = options;
    },
  };
  a.save(
    { headers: {} },
    response,
    { openai: "fake-persistent-key" },
    undefined,
    { remember: true },
  );
  assert.equal(opts.maxAge, REMEMBERED_SESSION_AGE);
  assert.equal(opts.httpOnly, true);
  assert.equal(opts.secure, true);
  assert.ok(!cookie.includes("fake-persistent"));
  now += SESSION_AGE + 1;
  const b = createSessionStore({ env, now: () => now });
  assert.equal(
    b.read({ headers: { cookie } }).session.keys.openai,
    "fake-persistent-key",
  );
  now += REMEMBERED_SESSION_AGE;
  assert.equal(b.read({ headers: { cookie } }).session, null);
  assert.throws(
    () =>
      createSessionStore({ env: {} }).save(
        { headers: {} },
        response,
        {},
        undefined,
        { remember: true },
      ),
    /encryption|ENCRYPTION/,
  );
});

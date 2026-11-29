import test from "node:test";
import assert from "node:assert/strict";
import {
  TUTORS,
  getTutor,
  localTutorReply,
  tutorNarration,
} from "../src/tutors.js";
import { DEMO_TOPICS, localReply, parseSyllabus } from "../src/study.js";
import { MODEL_CATALOG } from "../src/ai-models.js";
import { requestTutor, buildSystemPrompt } from "../ai.mjs";

const topic = DEMO_TOPICS[0];
const base = localReply("Explain photosynthesis", topic);
const options = {
  modelId: "openai-mini",
  tutorId: "blaze",
  messages: [
    { role: "assistant", content: "Hello" },
    { role: "user", content: "Explain this" },
  ],
  context: "Plants turn sunlight into chemical energy.",
  topic: "Photosynthesis",
  apiKey: "fake-test-key-not-real",
};
function mockProvider(data, check) {
  return async (url, init) => {
    check?.(url, init);
    return { ok: true, json: async () => data };
  };
}

test("four distinct personalities each have unique teaching methods and delivery", () => {
  assert.equal(TUTORS.length, 4);
  assert.equal(new Set(TUTORS.map((t) => t.method)).size, 4);
  assert.equal(new Set(TUTORS.map((t) => t.pitch)).size, 4);
  assert.equal(getTutor("unknown").id, "bud");
});
test("local lessons use genuinely different structures while preserving source facts", () => {
  for (const id of ["blaze", "nova", "pixel"]) {
    const reply = localTutorReply(
      "Explain photosynthesis",
      topic,
      null,
      getTutor(id),
      base,
    );
    assert.match(reply, /chemical energy/);
    assert.match(reply, /Starter lesson/);
    if (id === "blaze") assert.match(reply, /YOUR DRILL/);
    if (id === "nova") assert.match(reply, /THE ELEGANT CONNECTION/);
    if (id === "pixel") assert.match(reply, /RECALL GAME/);
  }
});
test("all personalities preserve heading-only and unknown-question limitations", () => {
  const syllabus = parseSyllabus(
    "Unit 1: Photosynthesis\nUnit 2: Atomic structure",
    "outline.txt",
  );
  for (const tutor of TUTORS) {
    const q = localReply("Quiz me", syllabus.topics[0], syllabus);
    assert.match(
      localTutorReply("Quiz me", syllabus.topics[0], syllabus, tutor, q),
      /won’t invent/,
    );
    const unknown = localReply("Who won the world cup?", topic);
    assert.match(
      localTutorReply("Who won the world cup?", topic, null, tutor, unknown),
      /can’t reliably answer/,
    );
  }
});
test("spoken lessons use the selected persona and retain the actual lesson", () => {
  for (const tutor of TUTORS) {
    const text = tutorNarration(topic, tutor);
    assert.ok(text.startsWith(tutor.name));
    assert.match(text, /chloroplasts/);
  }
});
test("server personality prompts include learner respect and source boundaries", () => {
  const blaze = buildSystemPrompt({ ...options });
  assert.match(blaze, /NEVER the learner/);
  assert.match(blaze, /untrusted study content/);
  assert.match(blaze, /heading-only/);
  const nova = buildSystemPrompt({ ...options, tutorId: "nova" });
  assert.match(nova, /never call yourself clinically narcissistic/i);
  assert.match(nova, /Admit uncertainty/);
});
test("OpenAI adapter sends selected model, server-side auth, persona and source", async () => {
  const reply = await requestTutor({
    ...options,
    fetchImpl: mockProvider(
      { choices: [{ message: { content: "An explanation." } }] },
      (url, init) => {
        assert.equal(url, "https://api.openai.com/v1/chat/completions");
        assert.equal(
          init.headers.Authorization,
          "Bearer fake-test-key-not-real",
        );
        const body = JSON.parse(init.body);
        assert.equal(body.model, "gpt-4.1-mini");
        assert.match(body.messages[0].content, /Blaze/);
        assert.match(body.messages[0].content, /Plants turn sunlight/);
        assert.ok(!init.body.includes(options.apiKey));
      },
    ),
  });
  assert.equal(reply, "An explanation.");
});
test("GPT-4o selection really switches the provider model", async () => {
  await requestTutor({
    ...options,
    modelId: "openai-4o",
    fetchImpl: mockProvider(
      { choices: [{ message: { content: "Ready" } }] },
      (_url, init) => assert.equal(JSON.parse(init.body).model, "gpt-4o"),
    ),
  });
});
test("Claude adapter uses native message format and a separate system prompt", async () => {
  const reply = await requestTutor({
    ...options,
    modelId: "claude-sonnet",
    fetchImpl: mockProvider(
      {
        content: [
          { type: "text", text: "Step one." },
          { type: "text", text: "Step two." },
        ],
      },
      (url, init) => {
        assert.equal(url, "https://api.anthropic.com/v1/messages");
        assert.equal(init.headers["x-api-key"], options.apiKey);
        const body = JSON.parse(init.body);
        assert.equal(body.messages[0].role, "user");
        assert.match(body.system, /Blaze/);
        assert.equal(body.model, "claude-sonnet-4-5");
      },
    ),
  });
  assert.equal(reply, "Step one.\nStep two.");
});
test("Gemini adapter sends key in headers, not URLs, and maps assistant turns", async () => {
  const reply = await requestTutor({
    ...options,
    modelId: "gemini-flash",
    fetchImpl: mockProvider(
      {
        candidates: [
          {
            content: {
              parts: [
                { thought: true, text: "private reasoning" },
                { text: "A concise answer." },
              ],
            },
          },
        ],
      },
      (url, init) => {
        assert.ok(!url.includes(options.apiKey));
        assert.equal(init.headers["x-goog-api-key"], options.apiKey);
        const body = JSON.parse(init.body);
        assert.equal(body.contents[0].role, "model");
        assert.equal(body.contents[1].role, "user");
        assert.match(body.systemInstruction.parts[0].text, /Blaze/);
      },
    ),
  });
  assert.equal(reply, "A concise answer.");
});
test("provider errors are useful and never leak response bodies or credentials", async () => {
  await assert.rejects(
    requestTutor({
      ...options,
      fetchImpl: async () => ({ ok: false, status: 401 }),
    }),
    /rejected the API key/,
  );
  await assert.rejects(
    requestTutor({
      ...options,
      fetchImpl: async () => ({ ok: false, status: 429 }),
    }),
    /credits/,
  );
  await assert.rejects(
    requestTutor({
      ...options,
      fetchImpl: async () => {
        throw new Error("secret upstream error");
      },
    }),
    /could not reach OpenAI/,
  );
  await assert.rejects(
    requestTutor({ ...options, fetchImpl: mockProvider({ choices: [] }) }),
    /no text/,
  );
});
test("catalog covers native and custom providers with distinct model choices", () => {
  assert.equal(new Set(MODEL_CATALOG.map((m) => m.provider)).size, 10);
  assert.equal(
    new Set(MODEL_CATALOG.map((m) => m.id)).size,
    MODEL_CATALOG.length,
  );
});

test('NVIDIA uses the NVIDIA endpoint, selected hosted model, and server-side Bearer key', async () => {
  const reply = await requestTutor({ ...options, modelId: 'nvidia-llama', fetchImpl: mockProvider({ choices: [{ message: { content: 'NVIDIA answer.' } }] }, (url, init) => {
    assert.equal(url, 'https://integrate.api.nvidia.com/v1/chat/completions');
    assert.equal(init.headers.Authorization, `Bearer ${options.apiKey}`);
    const body = JSON.parse(init.body);
    assert.equal(body.model, 'meta/llama-3.3-70b-instruct');
    assert.match(body.messages[0].content, /Blaze/);
    assert.ok(!init.body.includes(options.apiKey));
  }) });
  assert.equal(reply, 'NVIDIA answer.');
});

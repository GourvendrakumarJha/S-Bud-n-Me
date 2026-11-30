import test from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_TOPICS,
  normalizeText,
  parseSyllabus,
  localReply,
  buildStudyContext,
  formatTime,
  readStorage,
} from "../src/study.js";

const sample = `Chapter 1: Photosynthesis
Plants use light energy to produce glucose from water and carbon dioxide.
Chlorophyll is the green pigment that absorbs sunlight.

Chapter 2: Atoms
An atom is a basic unit of matter with a nucleus and electrons.
The proton number identifies an element.`;

test("normalizes whitespace without losing chapter breaks", () => {
  assert.equal(normalizeText(" A  B\r\n\n\nC\tD "), "A B\n\nC D");
});
test("rejects unreadable or too-short documents", () => {
  assert.throws(() => parseSyllabus("hi", "empty.pdf"), /readable text/);
});
test("extracts chapter headings and retains document source", () => {
  const result = parseSyllabus(sample, "biology.txt");
  assert.equal(result.topics.length, 2);
  assert.equal(result.name, "biology.txt");
  assert.equal(result.topics[0].title, "Chapter 1: Photosynthesis");
  assert.equal(result.topics[0].source, "biology.txt");
  assert.match(result.topics[0].points[0].text, /light energy/);
  assert.equal(result.topics[0].uploaded, true);
});
test("only creates source-grounded flashcards for uploaded notes", () => {
  const result = parseSyllabus(sample, "notes.md");
  for (const topic of result.topics)
    for (const [, answer] of topic.flashcards)
      assert.ok(result.text.includes(answer));
  assert.equal(result.topics[0].quiz, null);
});
test("does not invent notes when syllabus only lists headings", () => {
  const result = parseSyllabus(
    "Unit 1: Photosynthesis\nUnit 2: Atomic structure\nUnit 3: Probability",
    "outline.txt",
  );
  assert.equal(result.topics.length, 3);
  assert.equal(result.topics[0].flashcards.length, 0);
  assert.match(result.topics[0].intro, /lists/);
  assert.match(localReply("Quiz me", result.topics[0], result), /won’t invent/);
});
test("merges repeated headings without mixing up source offsets", () => {
  const result = parseSyllabus(
    "## Atoms\nAtoms contain a nucleus and electrons around it.\n## Atoms\nThe nucleus has protons and often neutrons.\n## Cells\nCells are the basic units of living organisms.",
    "notes.md",
  );
  assert.deepEqual(
    result.topics.map((t) => t.title),
    ["Atoms", "Cells"],
  );
  assert.match(
    result.topics[0].points.map((p) => p.text).join(" "),
    /neutrons/,
  );
  assert.match(result.topics[1].points[0].text, /living organisms/);
});
test("uses the filename for a document containing only prose", () => {
  const result = parseSyllabus(
    "Photosynthesis is the process by which plants convert light energy into stored chemical energy.",
    "My notes.txt",
  );
  assert.equal(result.topics[0].title, "My notes");
  assert.match(result.topics[0].points[0].text, /Photosynthesis/);
});
test("limits the roadmap to 24 topics", () => {
  const result = parseSyllabus(
    Array.from({ length: 40 }, (_, i) => `Unit ${i + 1}: Topic ${i + 1}`).join(
      "\n",
    ),
    "long.txt",
  );
  assert.ok(result.topics.length <= 24);
});
test("starter lessons have valid quizzes, unique IDs, and recall cards", () => {
  assert.equal(new Set(DEMO_TOPICS.map((t) => t.id)).size, DEMO_TOPICS.length);
  for (const topic of DEMO_TOPICS) {
    assert.ok(
      topic.quiz.answer >= 0 && topic.quiz.answer < topic.quiz.options.length,
    );
    assert.ok(topic.points.length >= 3);
    assert.ok(topic.flashcards.length >= 3);
  }
});
test("local tutor explains from the selected lesson", () => {
  assert.match(
    localReply("Explain photosynthesis", DEMO_TOPICS[0]),
    /chloroplasts/,
  );
  assert.match(
    localReply("Give me an example", DEMO_TOPICS[0]),
    /solar-powered kitchen/,
  );
  assert.match(localReply("Quiz me!", DEMO_TOPICS[0]), /Water/);
});
test("local tutor discloses limits for unrelated questions", () => {
  assert.match(
    localReply("Who won the world cup?", DEMO_TOPICS[0]),
    /local study mode/,
  );
});
test("local tutor finds relevant excerpts across uploaded material", () => {
  const result = parseSyllabus(sample, "my-syllabus.txt");
  const reply = localReply(
    "Tell me about proton number",
    result.topics[0],
    result,
  );
  assert.match(reply, /proton number identifies an element/);
  assert.match(reply, /my-syllabus.txt/);
});
test("AI context keeps the selected topic and relevant later passages", () => {
  const syllabus = {
    name: "large.txt",
    text:
      "Unrelated material. ".repeat(3000) +
      "\nQuantum tunneling is the special passage at the end.",
  };
  const context = buildStudyContext(
    "quantum tunneling",
    { ...DEMO_TOPICS[0], title: "Quantum tunneling" },
    syllabus,
  );
  assert.ok(context.length <= 45000);
  assert.match(context, /special passage at the end/);
});
test("formats focus time with leading zeros", () => {
  assert.equal(formatTime(1500), "25:00");
  assert.equal(formatTime(9), "00:09");
  assert.equal(formatTime(0), "00:00");
});
test("storage helper gracefully falls back when storage is unavailable", () => {
  assert.deepEqual(readStorage("unavailable", []), []);
});

import { parseSyllabus } from "./study.js";

export const FILE_ONLY_REFUSAL =
  "I couldn’t find a supported answer in the supplied teaching-file excerpts. I won’t add outside facts. Try another question or upload more detailed content.";

export function parseTeachingContent(text, filename) {
  const parsed = parseSyllabus(text, filename);
  return {
    ...parsed,
    teachingFile: true,
    topics: parsed.topics.map((topic) => {
      // The normal syllabus parser includes a study prompt for heading-only
      // outlines. Strict lessons must never mistake that generated prompt for facts.
      const points = topic.flashcards.length
        ? topic.points.filter((p) => parsed.text.includes(p.text))
        : [];
      return {
        ...topic,
        id: `content-${topic.id}`,
        subject: "Teaching file",
        intro: points.length
          ? `File-only lesson: excerpts from ${filename}. No outside facts are added.`
          : "This section contains an outline, not enough teaching detail. Upload fuller notes; I won’t invent an explanation.",
        description:
          points[0]?.text.slice(0, 95) || "Outline only · more content needed",
        points,
        flashcards: topic.flashcards.filter((card) =>
          parsed.text.includes(card[1]),
        ),
        analogy: null,
        equation: null,
        quiz: null,
      };
    }),
  };
}

export function formatFileExcerpts(excerpts) {
  return `From your teaching file [Teaching file]:\n\n${excerpts.map((text) => `“${text}”`).join("\n\n")}\n\nFile-only mode: source excerpts, without added facts.`;
}

export function fileOnlyReply(question, topic, document) {
  if (!document?.text?.trim()) return FILE_ONLY_REFUSAL;
  const ignored = new Set(
    "explain teach break down summarize summarise summary understand start hello please what when where which does could would about example examples simple simplify give tell file notes topic lesson this that with from your have only small steps".split(
      " ",
    ),
  );
  const terms = [
    ...new Set(
      question
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 2 && !ignored.has(w)),
    ),
  ];
  let excerpts;
  if (
    !terms.length ||
    (/explain|teach|summar|break/i.test(question) &&
      terms.every((term) => topic.title.toLowerCase().includes(term)))
  )
    excerpts = topic.points
      .map((p) => p.text)
      .filter((text) => document.text.includes(text));
  else
    excerpts = document.text
      .split(/\n+|(?<=[.!?])\s+/)
      .map((text) => ({
        text,
        score: terms.filter((term) => text.toLowerCase().includes(term)).length,
      }))
      .filter((p) => p.score > 0 && p.text.length > 24)
      .sort((a, b) => b.score - a.score)
      .map((p) => p.text);
  return excerpts?.length
    ? formatFileExcerpts(
        excerpts.slice(0, 3).map((text) => text.slice(0, 1200)),
      )
    : FILE_ONLY_REFUSAL;
}

// Strict AI mode is extractive, not a promise that an unconstrained LLM cannot
// hallucinate: discard its prose and accept only exact source substrings.
export function verifiedFileReply(reply, context) {
  try {
    const clean = reply
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    // Some otherwise capable models wrap valid JSON in a short preface.
    const start = clean.indexOf("{"),
      end = clean.lastIndexOf("}");
    const data = JSON.parse(
      start >= 0 && end >= start ? clean.slice(start, end + 1) : clean,
    );
    if (
      data.notFound === true ||
      !Array.isArray(data.excerpts) ||
      !data.excerpts.length ||
      data.excerpts.length > 5
    )
      return FILE_ONLY_REFUSAL;
    if (
      data.excerpts.some(
        (text) =>
          typeof text !== "string" ||
          text.trim().length < 20 ||
          text.length > 1800 ||
          !context.includes(text),
      )
    )
      return FILE_ONLY_REFUSAL;
    return formatFileExcerpts([...new Set(data.excerpts)]);
  } catch {
    return FILE_ONLY_REFUSAL;
  }
}

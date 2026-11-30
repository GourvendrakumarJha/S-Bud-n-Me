import { workspaceStorage } from "./workspace-store.js";
export const DEMO_TOPICS = [
  {
    id: "photosynthesis",
    title: "Photosynthesis",
    subject: "Biology",
    color: "mint",
    icon: "leaf",
    duration: 12,
    level: "The natural world",
    description: "A little sunshine. A lot of possibility.",
    intro:
      "Plants have a pretty amazing superpower: they can turn light into food. Let’s unpack how photosynthesis makes life on Earth possible.",
    points: [
      {
        title: "The big picture",
        text: "Photosynthesis converts light energy into chemical energy stored in glucose. Plants use carbon dioxide and water, and release oxygen as a by-product.",
      },
      {
        title: "Where the magic happens",
        text: "It happens in chloroplasts. The green pigment chlorophyll absorbs light, especially red and blue wavelengths. Light-dependent reactions occur in the thylakoid membranes.",
      },
      {
        title: "Two connected stages",
        text: "Light-dependent reactions make ATP and NADPH and release oxygen from water. The Calvin cycle uses ATP and NADPH to fix carbon dioxide into sugars in the stroma.",
      },
    ],
    analogy:
      "Think of a leaf as a tiny solar-powered kitchen. Sunlight supplies the power, water and carbon dioxide are the ingredients, and sugar is the meal!",
    equation: "6 CO₂ + 6 H₂O + light → C₆H₁₂O₆ + 6 O₂",
    flashcards: [
      [
        "What is the main purpose of photosynthesis?",
        "To convert light energy into chemical energy stored in sugars.",
      ],
      [
        "Which pigment absorbs sunlight?",
        "Chlorophyll, found in chloroplasts.",
      ],
      [
        "Where does the Calvin cycle take place?",
        "In the stroma of the chloroplast.",
      ],
      [
        "Where does the released oxygen come from?",
        "The splitting of water during light-dependent reactions.",
      ],
    ],
    quiz: {
      question:
        "Where does the oxygen released during photosynthesis come from?",
      options: ["Carbon dioxide", "Water", "Glucose", "Chlorophyll"],
      answer: 1,
      explanation:
        "Exactly! Water molecules are split during the light-dependent reactions, releasing oxygen. Carbon dioxide supplies the carbon used to build sugars.",
    },
  },
  {
    id: "atoms",
    title: "Atoms & molecules",
    subject: "Chemistry",
    color: "peach",
    icon: "atom",
    duration: 15,
    level: "The stuff of everything",
    description: "Small building blocks. Big discoveries.",
    intro:
      "Your desk, the air, even you — it all starts with atoms. Let’s meet the tiny building blocks that make up our world.",
    points: [
      {
        title: "Meet the atom",
        text: "An atom is the smallest unit of an element that retains its chemical identity. It has a dense nucleus surrounded by electrons.",
      },
      {
        title: "Three tiny players",
        text: "Protons have a positive charge, neutrons are neutral, and electrons have a negative charge. Protons and neutrons are in the nucleus. The proton count defines the element.",
      },
      {
        title: "Better together",
        text: "A molecule forms when two or more atoms bond together. Water, H₂O, has two hydrogen atoms and one oxygen atom. Not every compound consists of discrete molecules; table salt forms an ionic lattice.",
      },
    ],
    analogy:
      "Atoms are like individual LEGO bricks. Molecules are small creations made by joining those bricks in specific arrangements.",
    equation: "2 hydrogen atoms + 1 oxygen atom → H₂O",
    flashcards: [
      [
        "What defines an element?",
        "The number of protons in its nucleus (its atomic number).",
      ],
      ["What charge does an electron have?", "A negative electric charge."],
      ["What is a molecule?", "Two or more atoms chemically bonded together."],
      [
        "How many atoms are in one water molecule?",
        "Three: two hydrogen atoms and one oxygen atom.",
      ],
    ],
    quiz: {
      question: "Which particle determines the identity of an element?",
      options: ["Electron", "Neutron", "Proton", "Molecule"],
      answer: 2,
      explanation:
        "The number of protons is the atomic number. Change the number of protons, and you change the element!",
    },
  },
  {
    id: "quadratics",
    title: "Quadratic equations",
    subject: "Mathematics",
    color: "lavender",
    icon: "math",
    duration: 18,
    level: "Make it all add up",
    description: "Find your roots. And your confidence.",
    intro:
      "Curves, flying basketballs, and a whole lot of real-world problems have something in common: quadratics. You’ve got this — one step at a time.",
    points: [
      {
        title: "Spot a quadratic",
        text: "A quadratic equation can be written as ax² + bx + c = 0, where a is not zero. Its highest variable power is two, and its graph is a parabola.",
      },
      {
        title: "Find the roots",
        text: "Roots are x-values that make the equation equal zero. Try factoring first: x² − 5x + 6 = (x − 2)(x − 3), so the roots are 2 and 3.",
      },
      {
        title: "The formula that always works",
        text: "Use x = (−b ± √(b² − 4ac)) / 2a. The discriminant b² − 4ac tells you the type of roots: positive means two distinct real roots, zero one repeated real root, and negative two non-real complex roots.",
      },
    ],
    analogy:
      "Finding roots is like finding where a roller-coaster track touches ground level. A parabola can cross the ground twice, touch it once, or never meet it.",
    equation: "x = (−b ± √(b² − 4ac)) / 2a",
    flashcards: [
      [
        "What is the standard form of a quadratic?",
        "ax² + bx + c = 0, with a ≠ 0.",
      ],
      ["What shape is a quadratic graph?", "A parabola."],
      [
        "What are the roots of x² − 5x + 6 = 0?",
        "x = 2 and x = 3, because (x − 2)(x − 3) = 0.",
      ],
      [
        "What does a negative discriminant mean?",
        "The equation has no real roots, but has two non-real complex roots.",
      ],
    ],
    quiz: {
      question: "What are the roots of x² − 5x + 6 = 0?",
      options: ["1 and 6", "−2 and −3", "2 and 3", "−1 and −6"],
      answer: 2,
      explanation:
        "Nice work! (x − 2)(x − 3) expands to x² − 5x + 6. Setting each factor to zero gives x = 2 or x = 3.",
    },
  },
  {
    id: "cells",
    title: "Cells & their world",
    subject: "Biology",
    color: "mint",
    icon: "leaf",
    duration: 10,
    level: "The natural world",
    description: "A whole world, under the microscope.",
    intro:
      "Cells are the smallest units of life. Each one is a busy little world with specialized parts working together.",
    points: [
      {
        title: "A shared blueprint",
        text: "All cells have a cell membrane, cytoplasm, genetic material, and ribosomes. These structures help them maintain themselves and make proteins.",
      },
      {
        title: "A tale of two types",
        text: "Prokaryotic cells do not have a membrane-bound nucleus. Eukaryotic cells have a nucleus and membrane-bound organelles.",
      },
      {
        title: "Plant cell extras",
        text: "Plant cells typically have a cellulose cell wall, a large central vacuole, and chloroplasts in photosynthetic tissues. Animal cells do not have these features.",
      },
    ],
    analogy:
      "A cell is like a city: the membrane is the border, the nucleus holds the plans, and ribosomes are protein-making workshops.",
    flashcards: [
      ["What do ribosomes make?", "Proteins."],
      [
        "What distinguishes eukaryotic cells?",
        "A membrane-bound nucleus and other membrane-bound organelles.",
      ],
      ["What is the plant cell wall made of?", "Cellulose."],
    ],
    quiz: {
      question:
        "Which structure is found in both prokaryotic and eukaryotic cells?",
      options: ["Nucleus", "Chloroplast", "Ribosome", "Mitochondrion"],
      answer: 2,
      explanation:
        "Ribosomes are found in both types of cells, where they synthesize proteins.",
    },
  },
  {
    id: "reactions",
    title: "Chemical reactions",
    subject: "Chemistry",
    color: "peach",
    icon: "atom",
    duration: 14,
    level: "The stuff of everything",
    description: "When a little change makes something new.",
    intro:
      "Chemical reactions rearrange atoms to make new substances. Let’s look at what changes — and what stays the same.",
    points: [
      {
        title: "Reactants become products",
        text: "A chemical reaction breaks some bonds and forms new ones. Starting substances are reactants; the substances formed are products.",
      },
      {
        title: "Nothing disappears",
        text: "In a closed system, mass is conserved in a chemical reaction. Each type of atom must be balanced on both sides of a chemical equation.",
      },
      {
        title: "An energy exchange",
        text: "Exothermic reactions release energy to the surroundings, while endothermic reactions absorb it. Breaking bonds requires energy; forming bonds releases energy.",
      },
    ],
    analogy:
      "Imagine taking apart two LEGO models and using exactly the same bricks to build something different. The arrangement changes, but the bricks are conserved.",
    flashcards: [
      [
        "What are reactants?",
        "The starting substances in a chemical reaction.",
      ],
      [
        "What is conserved in an ordinary chemical reaction?",
        "Atoms of each element, and therefore total mass in a closed system.",
      ],
      [
        "What does an exothermic reaction do?",
        "Releases energy to the surroundings.",
      ],
    ],
    quiz: {
      question: "Which statement describes an endothermic reaction?",
      options: [
        "It creates atoms",
        "It absorbs energy",
        "It always produces light",
        "It destroys mass",
      ],
      answer: 1,
      explanation:
        "An endothermic reaction absorbs energy from its surroundings.",
    },
  },
  {
    id: "probability",
    title: "Everyday probability",
    subject: "Mathematics",
    color: "lavender",
    icon: "math",
    duration: 12,
    level: "Make it all add up",
    description: "A little chance to see things differently.",
    intro:
      "Probability helps us put numbers on uncertainty, from weather forecasts to rolling a die.",
    points: [
      {
        title: "A scale of possibility",
        text: "Probability ranges from 0 (impossible) to 1 (certain). For equally likely outcomes, probability is favorable outcomes divided by total outcomes.",
      },
      {
        title: "The other side",
        text: "The probability of an event not occurring is 1 minus the probability that it does occur. This is called the complement rule.",
      },
      {
        title: "Independent events",
        text: "For independent events, multiply their probabilities to find the probability that both occur. One fair coin toss does not affect the next.",
      },
    ],
    analogy:
      "A probability is like a possibility meter. Zero means “not happening,” one means “definitely,” and one-half means an even chance.",
    equation: "P(event) = favorable outcomes ÷ total equally likely outcomes",
    flashcards: [
      ["What is the probability of rolling a 6 on a fair die?", "1/6."],
      ["What is the complement rule?", "P(not A) = 1 − P(A)."],
      [
        "What is the probability of two heads in two independent fair coin tosses?",
        "1/2 × 1/2 = 1/4.",
      ],
    ],
    quiz: {
      question:
        "What is the probability of an even number on a fair six-sided die?",
      options: ["1/6", "1/3", "1/2", "2/3"],
      answer: 2,
      explanation:
        "There are three even numbers (2, 4, 6) out of six equally likely outcomes, so 3/6 = 1/2.",
    },
  },
];

export function normalizeText(text) {
  return text
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function parseSyllabus(text, filename) {
  const clean = normalizeText(text);
  if (clean.length < 30)
    throw new Error(
      "We couldn’t find enough readable text. Try a text-based PDF, Word document, or paste at least 30 characters of your syllabus.",
    );
  const lines = clean
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const plausible = lines.filter(
    (l) =>
      l.length >= 4 &&
      l.length <= 110 &&
      !/^(page\s*\d|\d+$|https?:|www\.|contents$|table of contents)/i.test(l),
  );
  const marked = plausible.filter((l) =>
    /^(?:#{1,4}\s|(?:unit|chapter|module|topic|section)\s+\w|\d+[.)\s:-]|[•●▪–*-]\s)/i.test(
      l,
    ),
  );
  const headingLike = plausible.filter(
    (l) => l.length <= 90 && !/[.!?]$/.test(l),
  );
  const headings = (marked.length ? marked : headingLike).slice(0, 24);
  let offset = 0;
  const sections = headings.map((line) => {
    const start = clean.indexOf(line, offset);
    offset = start + line.length;
    return {
      title: line.replace(/^(?:#{1,4}\s*|[•●▪–*-]\s*|\d+[.)]\s*)/, "").trim(),
      start,
      length: line.length,
    };
  });
  const merged = new Map();
  sections.forEach((section, i) => {
    const body = clean
      .slice(
        section.start + section.length,
        sections[i + 1]?.start ?? clean.length,
      )
      .trim();
    merged.set(
      section.title,
      [merged.get(section.title), body].filter(Boolean).join("\n"),
    );
  });
  if (!merged.size) merged.set(filename.replace(/\.[^.]+$/, ""), clean);
  const subjects = [
    { color: "mint", icon: "leaf" },
    { color: "peach", icon: "atom" },
    { color: "lavender", icon: "math" },
  ];
  const topics = [...merged].map(([title, body], i) => {
    const statements = body
      .split(/\n+|(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 24)
      .slice(0, 5);
    return {
      id: `upload-${Date.now()}-${i}`,
      title,
      subject: "Your syllabus",
      ...subjects[i % 3],
      duration: Math.max(5, Math.ceil(body.split(/\s+/).length / 100)),
      level: "Made for your curriculum",
      description:
        statements[0]?.slice(0, 95) || "Your next little learning adventure.",
      uploaded: true,
      intro: statements.length
        ? `Let’s explore ${title.toLowerCase()}, using the material in ${filename}.`
        : `Your syllabus lists “${title}”. Add detailed notes or connect AI for a full explanation. For now, let’s use this as your study roadmap.`,
      points: statements.length
        ? statements.map((s, j) => ({
            title: `From your notes · ${j + 1}`,
            text: s,
          }))
        : [
            {
              title: "Your study prompt",
              text: `Start with a definition of ${title.toLowerCase()}. Then find a worked example in your textbook, explain it in your own words, and test your recall without looking.`,
            },
          ],
      analogy: null,
      flashcards: statements.map((s, j) => [
        `Recall point ${j + 1} from “${title}”. What do your notes say?`,
        s,
      ]),
      quiz: null,
      source: filename,
    };
  });
  return {
    name: filename,
    text: clean,
    topics,
    uploadedAt: new Date().toISOString(),
  };
}

export function localReply(question, topic, syllabus) {
  const lower = question.toLowerCase();
  if (/hello|^hi\b|^hey\b/.test(lower))
    return `Hey, study buddy! I’m S-Bud. Ready to explore ${topic.title.toLowerCase()}? Ask for an explanation, an example, or a quick quiz.`;
  if (/quiz|test me|question/.test(lower))
    return topic.quiz
      ? `Here’s a little brain stretch!\n\n${topic.quiz.question}\n\n${topic.quiz.options.map((a, i) => `${String.fromCharCode(65 + i)}. ${a}`).join("\n")}\n\nChoose your answer in the “Quick check” below the lesson to see how you did.`
      : "Try this recall challenge: close your notes and explain this topic in three sentences. Then open the lesson to compare with your source. Your upload does not include a verified quiz, so I won’t invent one.";
  if (/analogy|example|simpl|easy|eli5/.test(lower) && topic.analogy)
    return `${topic.analogy}\n\n${topic.points[0].text}\n\nTry explaining that back to me in your own words!`;
  const words = lower.split(/\W+/).filter((w) => w.length > 3);
  const ranked = topic.points
    .map((p) => ({
      ...p,
      score: words.filter((w) =>
        `${p.title} ${p.text}`.toLowerCase().includes(w),
      ).length,
    }))
    .sort((a, b) => b.score - a.score);
  if (
    ranked[0]?.score > 0 ||
    /explain|teach|start|summar|understand|break/.test(lower)
  ) {
    const points = ranked.slice(0, 3);
    return `${topic.intro}\n\n${points.map((p, i) => `${i + 1}. ${p.title}\n${p.text}`).join("\n\n")}${topic.equation ? `\n\nKeep this handy: ${topic.equation}` : ""}\n\n${topic.uploaded ? `Source: ${syllabus?.name || "Your syllabus"}. I’m using excerpts, not generating extra facts.` : "From S-Bud’s starter lesson library."}`;
  }
  if (topic.uploaded && syllabus?.text) {
    const sentences = syllabus.text
      .split(/\n+|(?<=[.!?])\s+/)
      .filter((s) => s.length > 20);
    const matches = sentences
      .map((s) => ({
        text: s,
        score: words.filter((w) => s.toLowerCase().includes(w)).length,
      }))
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    if (matches.length)
      return `Here’s what I found in your uploaded material:\n\n${matches.map((m) => `“${m.text.slice(0, 700)}”`).join("\n\n")}\n\nSource: ${syllabus.name}. In local mode, I find relevant excerpts rather than generate new explanations.`;
  }
  return `That’s a thoughtful question! I’m in local study mode, so I can explain the lesson, share its examples, and find passages in your upload — but I can’t reliably answer that specific question yet.\n\nTry “Explain ${topic.title.toLowerCase()}” or “Give me an example.” For open-ended tutoring, the server owner can enable AI with an OpenAI API key.`;
}

// Keep the selected chapter first; rank remaining excerpts for longer documents.
export function buildStudyContext(
  question,
  topic,
  syllabus,
  { sourceOnly = false } = {},
) {
  if (sourceOnly) {
    if (!syllabus?.text?.trim()) return "";
    if (syllabus.text.length <= 40000) return syllabus.text;
    const terms = `${question} ${topic.title}`
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3);
    return (syllabus.text.match(/[\s\S]{1,1500}/g) || [])
      .map((text, index) => ({
        text,
        index,
        score: terms.filter((term) => text.toLowerCase().includes(term)).length,
      }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
      .slice(0, 22)
      .map((p) => p.text)
      .join("\n\n");
  }
  if (!syllabus) return JSON.stringify(topic);
  const material = `Document: ${syllabus.name}\nSelected topic: ${topic.title}\n${topic.points.map((p) => p.text).join("\n")}\n`;
  if (syllabus.text.length < 40000)
    return `${material}\nFull syllabus:\n${syllabus.text}`;
  const terms = [
    ...new Set(
      `${question} ${topic.title}`
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length > 3),
    ),
  ];
  const chunks = syllabus.text.match(/[\s\S]{1,1500}/g) || [];
  const ranked = chunks
    .map((text, index) => ({
      text,
      index,
      score: terms.reduce(
        (sum, t) => sum + (text.toLowerCase().split(t).length - 1),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return `${material}\nRelevant syllabus excerpts (document may be longer):\n${ranked
    .slice(0, 22)
    .map((c) => c.text)
    .join("\n\n")}`.slice(0, 45000);
}

export function formatTime(seconds) {
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
}

export function readStorage(key, fallback) {
  try {
    const value = workspaceStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

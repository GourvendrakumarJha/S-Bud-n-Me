import { validateChats } from "./chat-validation.js";
// Only study data belongs in a profile/backup. Never include API credentials.
export const WORKSPACE_KEYS = [
  "sbud-name",
  "sbud-voice",
  "sbud-tutor",
  "sbud-model",
  "sbud-syllabus",
  "sbud-teaching-file",
  "sbud-file-only",
  "sbud-progress",
  "sbud-chats",
];
let active = null;
export const workspaceStorage = {
  getItem(key) {
    return (active || localStorage).getItem(key);
  },
  setItem(key, value) {
    return (active || localStorage).setItem(key, value);
  },
  removeItem(key) {
    return (active || localStorage).removeItem(key);
  },
};
export function activateWorkspace(data, changed) {
  const values = { ...data };
  active = {
    getItem: (key) => values[key] ?? null,
    setItem(key, value) {
      if (!WORKSPACE_KEYS.includes(key))
        throw new Error("Unsupported workspace key");
      values[key] = String(value);
      changed({ ...values });
    },
    removeItem(key) {
      delete values[key];
      changed({ ...values });
    },
  };
  return () => ({ ...values });
}
export function clearActiveWorkspace() {
  active = null;
}
export function legacyWorkspace() {
  return Object.fromEntries(
    WORKSPACE_KEYS.map((key) => [key, localStorage.getItem(key)]).filter(
      ([, value]) => value !== null,
    ),
  );
}
export function validateWorkspace(data) {
  if (!data || Array.isArray(data) || typeof data !== "object")
    throw new Error("Invalid study backup");
  const result = {};
  for (const [key, value] of Object.entries(data)) {
    if (
      !WORKSPACE_KEYS.includes(key) ||
      typeof value !== "string" ||
      value.length > 1500000
    )
      throw new Error("Invalid study backup");
    const parsed = JSON.parse(value);
    if (key === "sbud-chats") {
      validateChats(parsed);
    } else if (key === "sbud-progress") {
      if (
        !parsed ||
        !Array.isArray(parsed.completed) ||
        !Array.isArray(parsed.reviewed) ||
        !Array.isArray(parsed.activity) ||
        typeof parsed.dailySeconds !== "object" ||
        !parsed.dailySeconds ||
        typeof parsed.quizAnswers !== "object" ||
        !parsed.quizAnswers ||
        !Number.isFinite(parsed.seconds) ||
        !Number.isFinite(parsed.sessions) ||
        parsed.seconds < 0 ||
        parsed.sessions < 0
      )
        throw new Error("Invalid progress in backup");
      if (
        parsed.completed.some((v) => typeof v !== "string") ||
        parsed.reviewed.some((v) => typeof v !== "string") ||
        parsed.activity.some(
          (v) =>
            !v ||
            typeof v.title !== "string" ||
            typeof v.date !== "string" ||
            !["focus", "lesson"].includes(v.type),
        ) ||
        Object.values(parsed.dailySeconds).some(
          (v) => !Number.isFinite(v) || v < 0,
        )
      )
        throw new Error("Invalid progress in backup");
    } else if (
      ["sbud-syllabus", "sbud-teaching-file"].includes(key) &&
      parsed !== null
    ) {
      if (
        typeof parsed?.text !== "string" ||
        !Array.isArray(parsed.topics) ||
        !parsed.topics.length ||
        parsed.topics.length > 24 ||
        parsed.topics.some(
          (t) =>
            typeof t.id !== "string" ||
            typeof t.title !== "string" ||
            !Array.isArray(t.points) ||
            !Array.isArray(t.flashcards) ||
            t.points.some((p) => typeof p.text !== "string") ||
            t.flashcards.some(
              (c) =>
                !Array.isArray(c) ||
                c.length !== 2 ||
                c.some((v) => typeof v !== "string"),
            ),
        )
      )
        throw new Error("Invalid teaching document in backup");
    } else if (key === "sbud-file-only") {
      if (typeof parsed !== "boolean") throw new Error("Invalid source mode");
    } else if (typeof parsed !== "string" || parsed.length > 500)
      throw new Error("Invalid preference in backup");
    result[key] = value;
  }
  return result;
}

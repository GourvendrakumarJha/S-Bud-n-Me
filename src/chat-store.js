import { validateChats } from "./chat-validation.js";
import { workspaceStorage } from "./workspace-store.js";
export const CHAT_KEY = "sbud-chats";
export function chatIdentity({
  tutorId,
  modelId,
  topicId,
  sourceOnly,
  text = "",
}) {
  // Fingerprint the complete source, not only its filename or upload timestamp.
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return JSON.stringify([
    tutorId,
    modelId,
    topicId,
    Boolean(sourceOnly),
    text.length,
    a >>> 0,
    b >>> 0,
  ]);
}

function read() {
  try {
    return validateChats(JSON.parse(workspaceStorage.getItem(CHAT_KEY)));
  } catch {
    return { version: 1, threads: [] };
  }
}
export function loadChat(id) {
  return read().threads.find((t) => t.id === id)?.messages || null;
}
export function saveChat(id, title, messages) {
  const store = read();
  store.threads = [
    {
      id,
      title: title.slice(0, 300),
      updatedAt: Date.now(),
      messages: messages
        .slice(-40)
        .map((m) => ({ role: m.role, content: m.content.slice(0, 20000) })),
    },
    ...store.threads.filter((t) => t.id !== id),
  ].slice(0, 8);
  while (JSON.stringify(store).length > 800000 && store.threads.length > 1)
    store.threads.pop();
  while (
    JSON.stringify(store).length > 800000 &&
    store.threads[0].messages.length > 2
  )
    store.threads[0].messages.shift();
  workspaceStorage.setItem(CHAT_KEY, JSON.stringify(store));
}

export function validateChats(value) {
  if (
    !value ||
    value.version !== 1 ||
    !Array.isArray(value.threads) ||
    value.threads.length > 8
  )
    throw new Error("Invalid chat history");
  for (const t of value.threads) {
    if (
      !t ||
      typeof t.id !== "string" ||
      t.id.length > 600 ||
      typeof t.title !== "string" ||
      t.title.length > 300 ||
      !Number.isFinite(t.updatedAt) ||
      !Array.isArray(t.messages) ||
      t.messages.length > 40 ||
      t.messages.some(
        (m) =>
          !m ||
          !["user", "assistant"].includes(m.role) ||
          typeof m.content !== "string" ||
          m.content.length > 20000,
      )
    )
      throw new Error("Invalid chat history");
  }
  return value;
}

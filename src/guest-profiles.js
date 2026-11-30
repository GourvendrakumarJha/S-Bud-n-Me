import { validateWorkspace } from "./workspace-store.js";

const INDEX = "sbud-profile-index";
export const ACTIVE_PROFILE = "sbud-active-profile";
const ITERATIONS = 210000;
const keyName = (id) => `sbud-profile:${id}`;
const validId = (id) =>
  typeof id === "string" && /^[a-z0-9][a-z0-9_-]{2,39}$/.test(id);
function encode(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}
function decode(text) {
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
}
async function derive(password, salt) {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: decode(salt),
      iterations: ITERATIONS,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export function listProfiles() {
  try {
    return JSON.parse(localStorage.getItem(INDEX) || "[]").filter(
      (p) => validId(p.id) && typeof p.name === "string",
    );
  } catch {
    return [];
  }
}
export function readProfile(id) {
  if (!validId(id))
    throw new Error(
      "Use a guest ID of 3–40 letters, numbers, underscores or hyphens.",
    );
  const raw = localStorage.getItem(keyName(id));
  if (!raw)
    throw new Error(
      "Guest ID not found on this device. Import its backup to use it on another device.",
    );
  const record = JSON.parse(raw);
  if (record.id !== id || record.version !== 1)
    throw new Error("Invalid guest profile");
  return record;
}
export function storeProfile(record) {
  localStorage.setItem(keyName(record.id), JSON.stringify(record));
  const index = listProfiles().filter((p) => p.id !== record.id);
  index.push({ id: record.id, name: record.name, protected: record.protected });
  localStorage.setItem(INDEX, JSON.stringify(index));
}
export async function createProfile({ id, name, password = "", data = {} }) {
  id = id.trim().toLowerCase();
  if (!validId(id))
    throw new Error(
      "Use a guest ID of 3–40 letters, numbers, underscores or hyphens.",
    );
  if (localStorage.getItem(keyName(id)))
    throw new Error(
      "This guest ID already exists on this device. Sign in instead.",
    );
  if (password && (password.length < 8 || password.length > 128))
    throw new Error("Use a password of 8–128 characters.");
  const record = {
    version: 1,
    id,
    name: name.trim().slice(0, 40) || "Alex",
    protected: Boolean(password),
    updatedAt: new Date().toISOString(),
  };
  if (password)
    record.salt = encode(crypto.getRandomValues(new Uint8Array(16)));
  const key = password ? await derive(password, record.salt) : null;
  const saved = await sealProfile(record, data, key);
  storeProfile(saved);
  return { record: saved, data, key };
}
export async function sealProfile(record, data, key) {
  validateWorkspace(data);
  const next = { ...record, updatedAt: new Date().toISOString() };
  if (next.protected) {
    if (!key) throw new Error("Unlock this guest ID first.");
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: new TextEncoder().encode(record.id),
      },
      key,
      new TextEncoder().encode(JSON.stringify(data)),
    );
    // Chunk encoding avoids overflowing the JS argument stack on larger notes.
    let binary = "";
    const bytes = new Uint8Array(cipher);
    for (let i = 0; i < bytes.length; i += 8192)
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    next.ciphertext = btoa(binary);
    next.iv = encode(iv);
    delete next.data;
  } else next.data = data;
  return next;
}
export async function unlockProfile(record, password = "") {
  if (!record.protected)
    return { record, data: validateWorkspace(record.data || {}), key: null };
  try {
    if (
      typeof record.salt !== "string" ||
      decode(record.salt).length !== 16 ||
      typeof password !== "string" ||
      password.length > 128
    )
      throw new Error();
    const key = await derive(password, record.salt);
    const plain = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: decode(record.iv),
        additionalData: new TextEncoder().encode(record.id),
      },
      key,
      decode(record.ciphertext),
    );
    return {
      record,
      key,
      data: validateWorkspace(JSON.parse(new TextDecoder().decode(plain))),
    };
  } catch {
    throw new Error(
      "Could not unlock this guest ID. Check your password or use a valid backup. There is no password recovery for device-local guests.",
    );
  }
}
export function parseProfileBackup(text) {
  if (text.length > 8000000) throw new Error("Backup must be under 8 MB.");
  const backup = JSON.parse(text);
  const r = backup.profile;
  if (
    backup.app !== "sbud" ||
    backup.version !== 1 ||
    !r ||
    !validId(r.id) ||
    r.version !== 1 ||
    typeof r.name !== "string" ||
    r.name.length > 40 ||
    typeof r.protected !== "boolean"
  )
    throw new Error("Not a valid S-Bud guest backup.");
  if (
    r.protected &&
    (typeof r.ciphertext !== "string" ||
      typeof r.iv !== "string" ||
      typeof r.salt !== "string")
  )
    throw new Error("Invalid encrypted backup.");
  return r;
}

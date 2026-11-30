import test from "node:test";
import assert from "node:assert/strict";
import {
  createProfile,
  readProfile,
  unlockProfile,
  sealProfile,
  storeProfile,
  listProfiles,
  parseProfileBackup,
} from "../src/guest-profiles.js";
import {
  activateWorkspace,
  clearActiveWorkspace,
  workspaceStorage,
  validateWorkspace,
} from "../src/workspace-store.js";

const values = new Map();
globalThis.localStorage = {
  getItem: (k) => values.get(k) ?? null,
  setItem: (k, v) => values.set(k, String(v)),
  removeItem: (k) => values.delete(k),
};
const progress = {
  completed: ["cells"],
  reviewed: ["card-1"],
  sessions: 1,
  seconds: 60,
  dailySeconds: { "2026-11-29": 60 },
  quizAnswers: {},
  activity: [],
};
const data = {
  "sbud-name": JSON.stringify("Learner"),
  "sbud-progress": JSON.stringify(progress),
};

test("guest passwords encrypt saved progress; wrong passwords and tampering fail closed", async () => {
  values.clear();
  const created = await createProfile({
    id: "secure-guest",
    name: "Learner",
    password: "test-password-123",
    data,
  });
  const stored = readProfile("secure-guest");
  assert.equal(stored.data, undefined);
  assert.ok(!JSON.stringify(stored).includes("test-password-123"));
  assert.ok(!JSON.stringify(stored).includes("card-1"));
  assert.deepEqual(
    (await unlockProfile(stored, "test-password-123")).data,
    data,
  );
  await assert.rejects(
    unlockProfile(stored, "wrong-password"),
    /Could not unlock/,
  );
  await assert.rejects(
    unlockProfile({ ...stored, id: "other-guest" }, "test-password-123"),
    /Could not unlock/,
  );
  const large = { "sbud-name": JSON.stringify("x".repeat(400)) };
  const next = await sealProfile(stored, large, created.key);
  assert.notEqual(next.iv, stored.iv);
  assert.deepEqual(
    (await unlockProfile(next, "test-password-123")).data,
    large,
  );
  await assert.rejects(
    createProfile({ id: "secure-guest", name: "Other" }),
    /already exists/,
  );
  await assert.rejects(
    createProfile({ id: "other-guest", name: "Other", password: "short" }),
    /8–128/,
  );
});

test("backup imports preserve encrypted profiles and never accept credentials as study data", async () => {
  values.clear();
  const created = await createProfile({
    id: "portable-guest",
    name: "Portable",
    password: "test-password-123",
    data,
  });
  const backup = JSON.stringify({
    app: "sbud",
    version: 1,
    profile: created.record,
  });
  const parsed = parseProfileBackup(backup);
  assert.deepEqual(
    (await unlockProfile(parsed, "test-password-123")).data,
    data,
  );
  assert.throws(
    () => validateWorkspace({ OPENAI_API_KEY: "secret" }),
    /Invalid/,
  );
  assert.throws(
    () => validateWorkspace({ "sbud-progress": JSON.stringify({}) }),
    /Invalid progress/,
  );
  for (const text of [
    "{}",
    JSON.stringify({ app: "sbud", version: 1, profile: { id: "../escape" } }),
    "x".repeat(8000001),
  ])
    assert.throws(() => parseProfileBackup(text));
});

test("workspace adapters isolate profiles and capture saves without persisting password data in plaintext", async () => {
  values.clear();
  let changed;
  const snapshot = activateWorkspace(data, (next) => {
    changed = next;
  });
  workspaceStorage.setItem("sbud-name", JSON.stringify("Changed learner"));
  assert.equal(
    JSON.parse(workspaceStorage.getItem("sbud-name")),
    "Changed learner",
  );
  assert.equal(localStorage.getItem("sbud-name"), null);
  assert.deepEqual(snapshot(), changed);
  workspaceStorage.removeItem("sbud-name");
  assert.equal(workspaceStorage.getItem("sbud-name"), null);
  activateWorkspace({}, () => {});
  assert.equal(workspaceStorage.getItem("sbud-progress"), null);
  clearActiveWorkspace();
  const plain = await createProfile({ id: "plain-guest", name: "Guest", data });
  assert.deepEqual((await unlockProfile(plain.record)).data, data);
  assert.equal(listProfiles()[0].id, "plain-guest");
  storeProfile({ ...plain.record, name: "Changed" });
  assert.equal(listProfiles().length, 1);
});

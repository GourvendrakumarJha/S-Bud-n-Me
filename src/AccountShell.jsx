import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ShieldCheck,
  Download,
  Upload,
  LogOut,
  Save,
  Sprout,
} from "lucide-react";
import App from "./App.jsx";
import {
  activateWorkspace,
  clearActiveWorkspace,
  legacyWorkspace,
  WORKSPACE_KEYS,
} from "./workspace-store.js";
import {
  ACTIVE_PROFILE,
  listProfiles,
  readProfile,
  createProfile,
  unlockProfile,
  sealProfile,
  storeProfile,
  parseProfileBackup,
} from "./guest-profiles.js";
import "./accounts.css";

export default function AccountShell() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accountPage, setAccountPage] = useState(false);
  const [mode, setMode] = useState("create");
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState("Saved on this device");
  const [importLegacy, setImportLegacy] = useState(true);
  const current = useRef(null),
    snapshot = useRef(null),
    queue = useRef(Promise.resolve()),
    input = useRef(null);
  const enqueue = (data) => {
    const owner = current.current;
    setSaveState("Saving…");
    const task = queue.current
      .catch(() => {})
      .then(async () => {
        const record = await sealProfile(owner.record, data, owner.key);
        storeProfile(record);
        owner.record = record;
        setSaveState(
          `Saved on this device · ${new Date().toLocaleTimeString()}`,
        );
        return record;
      });
    queue.current = task;
    task.catch(() =>
      setSaveState(
        "Save failed: browser storage may be full. Export a backup now.",
      ),
    );
    return task;
  };
  const enter = async (unlocked) => {
    let data = unlocked.record.importLegacy ? legacyWorkspace() : unlocked.data;
    const owner = { ...unlocked, record: { ...unlocked.record } };
    delete owner.record.importLegacy;
    current.current = owner;
    // Unprotected guests keep ordinary browser-local study data for offline use.
    // Password profiles never write their decrypted study data to localStorage.
    snapshot.current = activateWorkspace(data, (changed) => {
      if (!owner.record.protected)
        WORKSPACE_KEYS.forEach((key) =>
          changed[key] === undefined
            ? localStorage.removeItem(key)
            : localStorage.setItem(key, changed[key]),
        );
      enqueue(changed);
    });
    await enqueue(data);
    WORKSPACE_KEYS.forEach((key) => localStorage.removeItem(key));
    if (!owner.record.protected)
      Object.entries(data).forEach(([key, value]) =>
        localStorage.setItem(key, value),
      );
    localStorage.setItem(ACTIVE_PROFILE, owner.record.id);
    setSession(owner);
    setPassword("");
    setError("");
    setAccountPage(false);
  };
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const active = localStorage.getItem(ACTIVE_PROFILE);
        if (active) {
          const record = readProfile(active);
          if (record.protected) {
            setMode("signin");
            setId(active);
          } else {
            const unlocked = await unlockProfile(record);
            if (!cancelled) await enter(unlocked);
          }
        }
      } catch (e) {
        if (!cancelled) setError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    const warn = (e) => {
      if (saveState === "Saving…") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);
  const perform = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e.message || "This action could not be completed.");
    } finally {
      setBusy(false);
    }
  };
  const create = async (quick) => {
    const data =
      importLegacy && !listProfiles().length ? legacyWorkspace() : {};
    data["sbud-name"] = JSON.stringify(name.trim() || "Alex");
    await enter(
      await createProfile({
        id: quick ? `guest-${crypto.randomUUID().slice(0, 8)}` : id,
        name: name || "Alex",
        password: quick ? "" : password,
        data,
      }),
    );
  };
  const save = () =>
    perform(async () => {
      await enqueue(snapshot.current());
    });
  const exportBackup = () =>
    perform(async () => {
      // Export remains possible if browser storage is full and automatic save failed.
      await queue.current.catch(() => {});
      const owner = current.current;
      const record = await sealProfile(
        owner.record,
        snapshot.current(),
        owner.key,
      );
      const blob = new Blob(
        [JSON.stringify({ app: "sbud", version: 1, profile: record })],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = `sbud-${record.id}-backup.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  const restore = (file) =>
    perform(async () => {
      if (!file) return;
      if (file.size > 8000000) throw new Error("Backup must be under 8 MB.");
      const record = parseProfileBackup(await file.text());
      const existing = listProfiles().some((p) => p.id === record.id);
      if (
        existing &&
        !window.confirm(
          `Replace the saved workspace for ${record.id}? Export your current progress first.`,
        )
      )
        return;
      // A protected backup must be unlocked before it can replace any local data.
      const unlocked = await unlockProfile(record, password);
      await queue.current.catch(() => {});
      if (session) {
        await disconnect();
      }
      storeProfile(record);
      await enter(unlocked);
    });
  const disconnect = async () => {
    const response = await fetch("/api/connections", {
      method: "DELETE",
      credentials: "same-origin",
      headers: { "x-sbud-client": "web" },
    });
    if (!response.ok)
      throw new Error(
        "Could not disconnect AI credentials. Connect to the internet and retry signing out.",
      );
  };
  const logout = () =>
    perform(async () => {
      await enqueue(snapshot.current());
      await disconnect();
      window.speechSynthesis?.cancel();
      clearActiveWorkspace();
      WORKSPACE_KEYS.forEach((key) => localStorage.removeItem(key));
      localStorage.removeItem(ACTIVE_PROFILE);
      current.current = null;
      snapshot.current = null;
      setSession(null);
      setMode("signin");
      setPassword("");
      setAccountPage(false);
    });
  if (loading)
    return <div className="account-loading">Opening your study space…</div>;
  if (session && !accountPage)
    return (
      <>
        <App
          key={session.record.id}
          onAccount={() => setAccountPage(true)}
          onSave={save}
          onExport={exportBackup}
          saveState={saveState}
        />
        {error && (
          <div className="account-save-error" role="alert">
            {error}
            <button onClick={() => setError("")}>Dismiss</button>
          </div>
        )}
      </>
    );
  return (
    <main className="account-page">
      <section className="account-story">
        <a href="/" className="account-brand">
          <Sprout size={34} /> S-Bud.
        </a>
        <span className="account-eyebrow">YOUR NEXT LITTLE DISCOVERY</span>
        <h1>
          Your curiosity.
          <br />
          <em>A place to grow.</em>
        </h1>
        <p>
          Keep your lessons, your milestones, and your own little learning world
          together.
        </p>
        <div className="account-orbit">
          ✳
          <span>
            Small steps.
            <br />
            Saved progress.
          </span>
        </div>
        <div className="account-trust">
          <ShieldCheck size={18} /> Password guests encrypt study data on this
          device. Provider keys stay in protected server cookies, never in
          progress backups.
        </div>
      </section>
      <section className="account-card">
        <span className="account-eyebrow">
          {session ? "YOUR STUDY ID" : "WELCOME TO YOUR STUDY SPACE"}
        </span>
        <h2>
          {session
            ? `Hello, ${session.record.name}.`
            : mode === "create"
              ? "Make yourself at home."
              : "Welcome back, explorer."}
        </h2>
        {session ? (
          <>
            <p>
              Guest ID <strong>{session.record.id}</strong> ·{" "}
              {session.record.protected ? "Password protected" : "No password"}{" "}
              · Device-local account
            </p>
            <p className="account-notice">
              {saveState}. This is not cloud sync. Export a backup before
              changing devices or clearing browser data. Password guests need
              their password to unlock a backup; passwords cannot be recovered.
            </p>
            <div className="account-actions">
              <button
                className="button button-purple"
                disabled={busy}
                onClick={save}
              >
                <Save size={17} /> Save progress now
              </button>
              <button
                className="button button-white"
                disabled={busy}
                onClick={exportBackup}
              >
                <Download size={17} /> Export progress backup
              </button>
            </div>
            <label className="account-label">
              Backup password (only for importing an encrypted backup)
              <input
                type="password"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button
              className="button button-white"
              disabled={busy}
              onClick={() => input.current.click()}
            >
              <Upload size={16} /> Restore progress backup
            </button>
            <button
              className="button button-dark full-width"
              disabled={busy}
              onClick={() => setAccountPage(false)}
            >
              Back to my study space <ArrowRight size={16} />
            </button>
            <button className="account-link" disabled={busy} onClick={logout}>
              <LogOut size={16} /> Save & sign out (disconnects AI on this
              device)
            </button>
          </>
        ) : (
          <>
            <p>
              Create a guest ID, with an optional password, or return to a saved
              ID on this device.
            </p>
            <div className="account-tabs">
              <button
                className={mode === "create" ? "active" : ""}
                onClick={() => {
                  setMode("create");
                  setError("");
                }}
              >
                Create guest ID
              </button>
              <button
                className={mode === "signin" ? "active" : ""}
                onClick={() => {
                  setMode("signin");
                  setError("");
                }}
              >
                Sign in
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                perform(() =>
                  mode === "create"
                    ? create(false)
                    : unlockProfile(
                        readProfile(id.trim().toLowerCase()),
                        password,
                      ).then(enter),
                );
              }}
            >
              {mode === "create" && (
                <label className="account-label">
                  Your name
                  <input
                    value={name}
                    maxLength={40}
                    autoComplete="given-name"
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex"
                  />
                </label>
              )}
              <label className="account-label">
                Guest ID
                <input
                  required
                  value={id}
                  autoComplete="username"
                  pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,39}"
                  maxLength={40}
                  onChange={(e) => setId(e.target.value)}
                  placeholder="e.g. curious-alex"
                />
              </label>
              <label className="account-label">
                {mode === "create"
                  ? "Password (optional · at least 8 characters)"
                  : "Password (if you created one)"}
                <input
                  type="password"
                  value={password}
                  maxLength={128}
                  autoComplete={
                    mode === "create" ? "new-password" : "current-password"
                  }
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {mode === "create" && !listProfiles().length && (
                <label className="account-check">
                  <input
                    type="checkbox"
                    checked={importLegacy}
                    onChange={(e) => setImportLegacy(e.target.checked)}
                  />{" "}
                  Keep existing study data from this browser
                </label>
              )}
              <button
                className="button button-purple full-width"
                disabled={busy}
              >
                {busy
                  ? "Opening your workspace…"
                  : mode === "create"
                    ? "Create my guest ID"
                    : "Unlock my study space"}
                <ArrowRight size={17} />
              </button>
            </form>
            {mode === "create" && (
              <button
                className="button button-white full-width"
                disabled={busy}
                onClick={() => perform(() => create(true))}
              >
                Continue as guest · no password
              </button>
            )}
            <p className="account-notice">
              Guest IDs exist on this device, not on a server. A password
              encrypts your notes and progress at rest; you must unlock again
              after reopening. Without a password, anyone using this browser can
              open your profile.
            </p>
            <div className="account-social">
              <button disabled>Gmail / Google sign-in · setup required</button>
              <button disabled>Phone sign-in · setup required</button>
              <small>
                Cloud sign-in and sync need a configured authentication service.
                Device-local guest IDs work now.
              </small>
            </div>
            <button
              className="account-link"
              disabled={busy}
              onClick={() => input.current.click()}
            >
              Import a guest backup from another device
            </button>
          </>
        )}
        <input
          ref={input}
          className="visually-hidden"
          aria-label="Import progress backup"
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            restore(e.target.files[0]);
            e.target.value = "";
          }}
        />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  );
}

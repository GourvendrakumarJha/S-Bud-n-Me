import React, { useEffect, useState } from "react";
import {
  Download,
  Monitor,
  Smartphone,
  WifiOff,
  ShieldCheck,
  ArrowUpRight,
  Check,
  Share,
  ExternalLink,
} from "lucide-react";
import TutorAvatar from "./TutorAvatar.jsx";
import { TUTORS } from "./tutors.js";

export function useInstall() {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(
    () =>
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean(navigator.standalone),
  );
  const [offline, setOffline] = useState(!navigator.onLine);
  useEffect(() => {
    const available = (e) => {
      e.preventDefault();
      setPrompt(e);
    };
    const done = () => {
      setInstalled(true);
      setPrompt(null);
    };
    const network = () => setOffline(!navigator.onLine);
    const mode = window.matchMedia("(display-mode: standalone)");
    const change = () =>
      setInstalled(mode.matches || Boolean(navigator.standalone));
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", done);
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    mode.addEventListener("change", change);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", done);
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      mode.removeEventListener("change", change);
    };
  }, []);
  const install = async () => {
    if (!prompt) return false;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    setPrompt(null);
    if (choice.outcome === "accepted") setInstalled(true);
    return choice.outcome === "accepted";
  };
  return { installed, offline, canPrompt: Boolean(prompt), install };
}

export default function InstallApp({ installState }) {
  const [tab, setTab] = useState(
    /iPhone|iPad|iPod/.test(navigator.userAgent)
      ? "ios"
      : /Android/.test(navigator.userAgent)
        ? "android"
        : "desktop",
  );
  const [error, setError] = useState("");
  const embedded = window.self !== window.top;
  const install = async () => {
    try {
      await installState.install();
    } catch {
      setError(
        "The browser could not open installation. Try the steps below in a full browser tab.",
      );
    }
  };
  return (
    <div className="install-panel">
      <div className="install-app-icon">
        <TutorAvatar tutor={TUTORS[0]} />
      </div>
      <span className="studio-kicker">YOUR STUDY CREW. TO GO.</span>
      <h2>
        Big personality.
        <br />
        <span>Now pocket-sized.</span>
      </h2>
      <p>
        Give S-Bud a home on your phone or desktop.
        <br />
        Your tutors, notes, and little wins. One tap away.
      </p>
      <div className="install-perks">
        <span>
          <WifiOff size={16} />
          Offline study tools
        </span>
        <span>
          <ShieldCheck size={16} />
          No account needed
        </span>
        <span>
          <Smartphone size={16} />
          Phone & desktop
        </span>
      </div>
      {installState.installed ? (
        <div className="installed-status">
          <Check size={19} />
          S-Bud is installed. You’re all set.
        </div>
      ) : installState.canPrompt && !embedded ? (
        <button className="button button-purple full-width" onClick={install}>
          <Download size={18} />
          Install S-Bud
          <ArrowUpRight size={17} />
        </button>
      ) : (
        <div className="install-browser-note">
          <Download size={18} />
          <p>
            {embedded
              ? "Open S-Bud in its own browser tab to install. Embedded previews cannot reliably show the install prompt."
              : "Install from your browser using the steps below. Availability depends on your device and browser."}
          </p>
        </div>
      )}
      {embedded && (
        <a
          className="button button-purple full-width open-app-tab"
          href={`${window.location.origin}${window.location.pathname}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open app in a new tab
          <ExternalLink size={15} />
        </a>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="install-tabs">
        {[
          { id: "desktop", icon: Monitor, label: "Desktop" },
          { id: "android", icon: Smartphone, label: "Android" },
          { id: "ios", icon: Share, label: "iPhone / iPad" },
        ].map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? "active" : ""}
            onClick={() => setTab(t.id)}
          >
            <t.icon size={14} />
            {t.label}
          </button>
        ))}
      </div>
      <ol className="install-steps">
        {(tab === "ios"
          ? [
              "Open this app in Safari in a full browser tab.",
              "Tap Share, then choose “Add to Home Screen”.",
              "Keep “Open as Web App” enabled if shown, then tap Add.",
            ]
          : tab === "android"
            ? [
                "Open this app in Chrome in a full browser tab.",
                "Tap the browser’s ⋮ menu, then “Install app” or “Add to Home screen”.",
                "Confirm Install. Find S-Bud in your app drawer or home screen.",
              ]
            : [
                "Open this app in Chrome or Edge in a full browser tab.",
                "Click the install icon in the address bar, or use the browser menu → “Install S-Bud”.",
                "Launch S-Bud from your desktop or app launcher.",
              ]
        ).map((s, i) => (
          <li key={i}>
            <span>0{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
      <div className="install-fine-print">
        <strong>A web app that feels at home.</strong>
        <p>
          This is an installable PWA, not an APK or App Store download.
          Installation requires HTTPS and a supported browser. In development,
          run the production build first. Once loaded, the app shell, starter
          lessons, saved syllabus, flashcards, and timers work offline. AI and
          some speech services still need internet. Installation doesn’t sync
          browser data across devices.
        </p>
      </div>
    </div>
  );
}

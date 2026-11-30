import { chatIdentity, loadChat, saveChat } from "./chat-store.js";
import { workspaceStorage } from "./workspace-store.js";
import { parseTeachingContent, fileOnlyReply } from "./file-only.js";
import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  LayoutGrid,
  BookOpen,
  MessageCircle,
  Layers,
  ChartNoAxesCombined,
  Settings,
  Plus,
  Search,
  Bell,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Clock3,
  Play,
  Pause,
  X,
  Upload,
  FileText,
  Check,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  RotateCcw,
  CheckCircle2,
  Target,
  Leaf,
  Atom,
  Sigma,
  Headphones,
  HelpCircle,
  Trophy,
  CalendarDays,
  Menu,
  Lightbulb,
  WandSparkles,
  ShieldCheck,
  Coffee,
  LoaderCircle,
  UsersRound,
  Download,
  Cpu,
  WifiOff,
} from "lucide-react";
import Buddy, { SproutArt } from "./Buddy.jsx";
import TutorsPage, { TutorCards, TutorShowcase } from "./TutorExperience.jsx";
import TutorAvatar from "./TutorAvatar.jsx";
import { getTutor, localTutorReply, tutorNarration } from "./tutors.js";
import { MODEL_CATALOG, openRouterModel, nativeModel } from "./ai-models.js";
import ModelPanel from "./ModelPanel.jsx";
import InstallApp, { useInstall } from "./InstallApp.jsx";
import {
  DEMO_TOPICS,
  parseSyllabus,
  localReply,
  buildStudyContext,
  formatTime,
  readStorage,
} from "./study.js";

const NAV = [
  { id: "dashboard", label: "My dashboard", icon: LayoutGrid },
  {
    id: "tutors",
    label: "Meet your tutors",
    icon: UsersRound,
    badge: "4 VIBES",
  },
  { id: "syllabus", label: "My syllabus", icon: BookOpen },
  { id: "study", label: "Study with S-Bud", icon: MessageCircle, badge: "NEW" },
  { id: "flashcards", label: "Flashcards", icon: Layers },
  { id: "progress", label: "My progress", icon: ChartNoAxesCombined },
];
const TODAY = new Date().toISOString().slice(0, 10);
const DEFAULT_PROGRESS = {
  completed: [],
  reviewed: [],
  sessions: 0,
  seconds: 0,
  dailySeconds: {},
  quizAnswers: {},
  activity: [],
};

function SubjectIcon({ type, size = 25, ...rest }) {
  const Icon = type === "leaf" ? Leaf : type === "atom" ? Atom : Sigma;
  return <Icon size={size} {...rest} />;
}
function Logo({ small = false }) {
  return (
    <div className={`brand ${small ? "brand-small" : ""}`}>
      <span className="brand-mark">
        <svg viewBox="0 0 32 32" fill="none">
          <path
            d="M16 3c3-6 9 0 8 5 7-1 10 7 4 10 5 6-2 12-7 8-1 8-10 8-11 1-6 3-12-4-7-9-7-3-3-11 3-10C5 2 12-1 16 3Z"
            fill="currentColor"
          />
          <path
            d="M12 14v3m8-3v3m-8 4q4 4 8 0"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span>
        S-Bud<span className="brand-dot">.</span>
      </span>
      {!small && <span className="brand-beta">BETA</span>}
    </div>
  );
}

function Dialog({ children, title, subtitle, onClose, className = "" }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const previous = document.activeElement;
    const elements = () =>
      [
        ...(ref.current?.querySelectorAll(
          'button, input, select, textarea, [tabindex="0"]',
        ) || []),
      ].filter((el) => !el.disabled);
    elements()[0]?.focus();
    function onKey(e) {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab") {
        const els = elements();
        const first = els[0];
        const last = els.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = old;
      previous?.focus();
    };
  }, []);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        className={`modal ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={ref}
      >
        <button
          className="icon-btn modal-close"
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
        <div className="modal-heading">
          <span className="eyebrow">
            <Sparkles size={13} /> A LITTLE STEP, A BIG START
          </span>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {children}
      </section>
    </div>
  );
}

function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const [speakerId, setSpeakerId] = useState("bud");
  const [voices, setVoices] = useState([]);
  const [voiceName, setVoiceName] = useState(() =>
    readStorage("sbud-voice", ""),
  );
  const supported = "speechSynthesis" in window;
  useEffect(() => {
    if (!supported) return;
    const update = () =>
      setVoices(
        window.speechSynthesis
          .getVoices()
          .filter((v) => v.lang.startsWith("en")),
      );
    update();
    window.speechSynthesis.addEventListener("voiceschanged", update);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", update);
      window.speechSynthesis.cancel();
    };
  }, [supported]);
  const stop = () => {
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  };
  const speak = (text, style = {}) => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*#]/g, ""));
    utterance.voice =
      voices.find((v) => v.name === voiceName) ||
      voices.find((v) =>
        /samantha|google us english|jenny|aria/i.test(v.name),
      ) ||
      voices[0] ||
      null;
    utterance.rate = style.rate || 0.94;
    utterance.pitch = style.pitch || 1.08;
    utterance.onstart = () => {
      setSpeakerId(style.id || "bud");
      setSpeaking(true);
    };
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  };
  return {
    speaking,
    speakerId,
    speak,
    stop,
    voices,
    voiceName,
    supported,
    setVoiceName: (v) => {
      setVoiceName(v);
      workspaceStorage.setItem("sbud-voice", JSON.stringify(v));
    },
  };
}

const ChatContent = React.lazy(() => import("./ChatContent.jsx"));

export default function App({ onAccount, onSave, onExport, saveState } = {}) {
  const [page, setPage] = useState("dashboard");
  const [syllabusDocument, setSyllabus] = useState(() =>
    readStorage("sbud-syllabus", null),
  );
  const [teachingFile, setTeachingFile] = useState(() =>
    readStorage("sbud-teaching-file", null),
  );
  const [fileOnly, setFileOnly] = useState(
    () => readStorage("sbud-file-only", false) === true,
  );
  const sourceOnly = Boolean(fileOnly && teachingFile?.text);
  const syllabus = sourceOnly ? teachingFile : syllabusDocument;
  const [progress, setProgress] = useState(() => ({
    ...DEFAULT_PROGRESS,
    ...readStorage("sbud-progress", {}),
  }));
  const [name, setName] = useState(() => readStorage("sbud-name", "Alex"));
  const [modal, setModal] = useState(() =>
    window.location.hash === "#ai" ? "models" : null,
  );
  const [activeTopicId, setActiveTopicId] = useState(null);
  const [filter, setFilter] = useState("All subjects");
  const [query, setQuery] = useState("");
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [aiStatus, setAiStatus] = useState({ aiAvailable: false, models: [] });
  const [statusChecked, setStatusChecked] = useState(false);
  const [tutorId, setTutorId] = useState(() =>
    readStorage("sbud-tutor", "bud"),
  );
  const [modelChoice, setModelChoice] = useState(() =>
    readStorage("sbud-model", "auto"),
  );
  const tutor = getTutor(tutorId);
  const installState = useInstall();
  const baseModels = aiStatus.models?.length
    ? aiStatus.models
    : MODEL_CATALOG.map((m) => ({
        ...m,
        available: aiStatus.aiAvailable && m.provider === "openai",
      }));
  const dynamicChoice =
    openRouterModel(modelChoice) || nativeModel(modelChoice);
  const routerConnection = baseModels.find(
    (m) => m.provider === dynamicChoice?.provider,
  );
  const availableModels =
    dynamicChoice && !baseModels.some((m) => m.id === modelChoice)
      ? [
          ...baseModels,
          {
            ...dynamicChoice,
            available: Boolean(routerConnection?.available),
            sessionKey: Boolean(routerConnection?.sessionKey),
          },
        ]
      : baseModels;
  const desiredModel =
    modelChoice === "auto"
      ? (
          availableModels.find((m) => m.available && m.verifiedAt) ||
          availableModels.find((m) => m.available)
        )?.id
      : modelChoice;
  const effectiveModel = availableModels.some(
    (m) => m.id === desiredModel && m.available,
  )
    ? desiredModel
    : "local";
  const connectionLost =
    statusChecked &&
    !["auto", "local"].includes(modelChoice) &&
    effectiveModel === "local";
  const selectedModel =
    effectiveModel === "local"
      ? null
      : availableModels.find((m) => m.id === effectiveModel);
  const aiAvailable = Boolean(selectedModel);
  const [focusSeconds, setFocusSeconds] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusDuration, setFocusDuration] = useState(25);
  const [focusFinished, setFocusFinished] = useState(false);
  const speech = useSpeech();
  const topics = syllabus?.topics || DEMO_TOPICS;
  const chooseTutor = (value) => {
    speech.stop();
    setTutorId(value.id);
    workspaceStorage.setItem("sbud-tutor", JSON.stringify(value.id));
  };
  const chooseModel = (value) => {
    speech.stop();
    setModelChoice(value);
    workspaceStorage.setItem("sbud-model", JSON.stringify(value));
  };
  const previewTutor = (value) => {
    if (speech.speaking && speech.speakerId === value.id) {
      speech.stop();
      return;
    }
    if (speech.supported) speech.speak(value.preview, value);
    else setToast("Try Chrome, Edge, or Safari to hear your tutor.");
  };
  const refreshModels = () =>
    fetch("/api/status")
      .then((r) => r.json())
      .then((data) => {
        setAiStatus(data);
        setStatusChecked(true);
      })
      .catch(() => {});
  const closeModels = () => {
    setModal(null);
    if (window.location.hash === "#ai")
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
  };
  const openModels = () => {
    refreshModels();
    setModal("models");
  };
  const activeTopic =
    topics.find((t) => t.id === activeTopicId) ||
    topics.find((t) => !progress.completed.includes(t.id)) ||
    topics[0];
  const todaySeconds = progress.dailySeconds[TODAY] || 0;
  const completed = topics.filter((t) =>
    progress.completed.includes(t.id),
  ).length;
  const dailyPercent = Math.min(100, Math.round((todaySeconds / 1800) * 100));
  const subjects = [...new Set(topics.map((t) => t.subject))];
  const notify = (text) => setToast(text);
  useEffect(() => {
    try {
      workspaceStorage.setItem("sbud-progress", JSON.stringify(progress));
    } catch {
      setToast("Your browser storage is full. Progress may not be saved.");
    }
  }, [progress]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(""), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  useEffect(() => {
    refreshModels();
    const refresh = () => {
      if (document.visibilityState === "visible") refreshModels();
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    speech.stop();
    window.scrollTo(0, 0);
  }, [page]);
  useEffect(() => {
    if (!focusRunning) return;
    let lastTick = Date.now();
    let remaining = focusSeconds;
    const tick = setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastTick) / 1000);
      if (!elapsed || !remaining) return;
      lastTick += elapsed * 1000;
      const studied = Math.min(elapsed, remaining);
      remaining -= studied;
      setFocusSeconds(remaining);
      const day = new Date().toISOString().slice(0, 10);
      setProgress((p) => ({
        ...p,
        seconds: p.seconds + studied,
        dailySeconds: {
          ...p.dailySeconds,
          [day]: (p.dailySeconds[day] || 0) + studied,
        },
      }));
    }, 500);
    return () => clearInterval(tick);
  }, [focusRunning]);
  useEffect(() => {
    if (focusSeconds === 0 && focusRunning) {
      setFocusRunning(false);
      setFocusFinished(true);
      setProgress((p) => ({
        ...p,
        sessions: p.sessions + 1,
        activity: [
          ...p.activity,
          {
            date: new Date().toISOString(),
            type: "focus",
            title: `${focusDuration}-minute focus session`,
          },
        ].slice(-50),
      }));
      notify("Focus session complete. Look at you grow!");
    }
  }, [focusSeconds, focusRunning]);
  const navigate = (id) => {
    setPage(id);
    setQuery("");
    setSidebarOpen(false);
    setNotificationOpen(false);
  };
  const startTopic = (topic) => {
    speech.stop();
    setActiveTopicId(topic.id);
    navigate("study");
  };
  const markComplete = (topic) => {
    if (!progress.completed.includes(topic.id)) {
      setProgress((p) => ({
        ...p,
        completed: [...p.completed, topic.id],
        activity: [
          ...p.activity,
          {
            date: new Date().toISOString(),
            type: "lesson",
            title: topic.title,
          },
        ].slice(-50),
      }));
      notify("One more aha moment in the books. Nice work!");
    }
  };
  const onUpload = (data) => {
    try {
      workspaceStorage.setItem("sbud-syllabus", JSON.stringify(data));
    } catch {
      throw new Error(
        "This document is too large for your browser storage. Try a shorter syllabus.",
      );
    }
    setSyllabus(data);
    setActiveTopicId(data.topics[0].id);
    setFilter("All subjects");
    setModal(null);
    navigate("syllabus");
    notify(
      sourceOnly
        ? "Syllabus saved separately. File-only teaching is still on. Turn it off to use this syllabus."
        : `Your learning adventure is ready — ${data.topics.length} topics found!`,
    );
  };
  const changeFileOnly = (enabled) => {
    speech.stop();
    workspaceStorage.setItem("sbud-file-only", JSON.stringify(enabled));
    setFileOnly(enabled);
    setActiveTopicId(null);
    setFilter("All subjects");
    setQuery("");
  };
  const onContentUpload = (data) => {
    try {
      workspaceStorage.setItem("sbud-teaching-file", JSON.stringify(data));
      workspaceStorage.setItem("sbud-file-only", "true");
    } catch {
      throw new Error(
        "This content is too large for browser storage. Try a shorter file.",
      );
    }
    speech.stop();
    setTeachingFile(data);
    setFileOnly(true);
    setActiveTopicId(data.topics[0].id);
    setFilter("All subjects");
    setQuery("");
    setModal(null);
    navigate("syllabus");
    notify(
      "Teaching file ready. File-only mode is on; your syllabus is kept separately.",
    );
  };
  const filteredTopics = topics.filter(
    (t) =>
      (filter === "All subjects" || t.subject === filter) &&
      `${t.title} ${t.subject}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div
      className={`app-shell studio-shell mood-${tutor.id}`}
      style={{ "--active-tutor": tutor.color }}
    >
      {sidebarOpen && (
        <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} />
      )}
      <aside className={`sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <a
          className="logo-link"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("dashboard");
          }}
          aria-label="S-Bud home"
        >
          <Logo />
        </a>
        <div className="workspace-label">
          <span className="workspace-dot" /> YOUR LITTLE LEARNING SPACE
        </div>
        <nav className="primary-nav" aria-label="Main navigation">
          {NAV.map((item) => (
            <button
              key={item.id}
              className={`nav-item ${page === item.id ? "active" : ""}`}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={19} />
              <span>{item.label}</span>
              {item.badge && <span className="nav-badge">{item.badge}</span>}
              {page === item.id && <span className="nav-active-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="sidebar-install"
            onClick={() => setModal("install")}
          >
            <span className="install-small-icon">
              <Download size={18} />
            </span>
            <span>
              <strong>
                {installState.installed
                  ? "Your app is installed"
                  : "Take the crew with you"}
              </strong>
              <small>
                {installState.installed
                  ? "Your study space, one tap away"
                  : "Install S-Bud · phone & desktop"}
              </small>
            </span>
            <ArrowUpRight size={14} />
          </button>
          <div className="growth-card">
            <SproutArt />
            <h3>
              Small steps.
              <br />
              Big brain energy.
            </h3>
            <p>
              A little learning every day
              <br />
              goes a long, long way.
            </p>
            <button onClick={() => setModal("focus")}>
              Let’s make time <ArrowUpRight size={14} />
            </button>
          </div>
          <button
            className="nav-item settings-nav"
            onClick={() => setModal("settings")}
          >
            <Settings size={18} />
            <span>Settings & preferences</span>
          </button>
          <button className="profile" onClick={() => setModal("settings")}>
            <span className="profile-avatar">
              {name.slice(0, 1).toUpperCase()}
            </span>
            <span>
              <strong>{name}</strong>
              <small>A beautifully curious mind</small>
            </span>
            <ChevronDown size={15} />
          </button>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>
            <span className="breadcrumb">
              My workspace <ChevronRight size={13} />{" "}
              <span>{NAV.find((n) => n.id === page)?.label}</span>
            </span>
          </div>
          <div className="topbar-right">
            {onAccount && (
              <button className="account-topbar-button" onClick={onAccount}>
                My account
              </button>
            )}
            <button
              className="header-model-selector local-mode"
              onClick={openModels}
              aria-label="Choose AI model"
            >
              <span className={aiAvailable ? "ai-ready-dot" : ""} />
              <Cpu size={14} />
              {aiAvailable ? selectedModel.name : "Connect AI"}
              <ChevronDown size={12} />
            </button>
            <button
              className="header-install-button"
              onClick={() => setModal("install")}
            >
              <Download size={14} />
              <span>
                {installState.installed ? "Installed" : "Install app"}
              </span>
            </button>
            <div className="header-divider" />
            <button
              className={`icon-btn notification-btn ${notificationOpen ? "selected" : ""}`}
              onClick={() => setNotificationOpen(!notificationOpen)}
              aria-label="Notifications"
              aria-expanded={notificationOpen}
            >
              <Bell size={19} />
              <span className="notification-dot" />
            </button>
            <button
              className="small-avatar"
              onClick={() => setModal("settings")}
              aria-label="Your profile"
            >
              {name.slice(0, 1).toUpperCase()}
            </button>
          </div>
          {notificationOpen && (
            <div className="notification-popover">
              <h3>
                A little nudge <Sparkles size={15} />
              </h3>
              <p>
                {completed
                  ? `You’ve explored ${completed} topic${completed > 1 ? "s" : ""}. Keep that curiosity going!`
                  : "Your next aha moment is waiting. Start a lesson or bring your own syllabus."}
              </p>
              <button
                onClick={() => {
                  setNotificationOpen(false);
                  setModal("focus");
                }}
              >
                Make a little focus time <ArrowRight size={15} />
              </button>
              <span>Just for you · today</span>
            </div>
          )}
        </header>

        <main
          className={`main-content ${page === "study" ? "study-main" : ""}`}
        >
          {connectionLost && (
            <div className="connection-warning" role="alert">
              Your selected AI connection is unavailable or expired. Saved
              lessons still work, but local study mode is not a replacement for
              AI answers.
              <button onClick={openModels}>Reconnect AI</button>
              <button onClick={() => chooseModel("local")}>
                Use local mode explicitly
              </button>
            </div>
          )}
          {["dashboard", "syllabus", "study", "flashcards"].includes(page) && (
            <section
              className="teaching-source-panel"
              aria-label="Teaching content source"
            >
              <div>
                <strong>
                  <ShieldCheck size={17} /> Optional teaching content
                </strong>
                <p>
                  {teachingFile
                    ? teachingFile.name
                    : "Upload notes or a textbook chapter separately from your syllabus."}
                </p>
                <small>
                  {sourceOnly
                    ? "FILE-ONLY ON · Lessons, cards, speech, and chat use this file. Answers are verified source excerpts; missing answers are not invented. Long files use selected excerpts."
                    : "File-only mode is off. Your normal syllabus or starter lessons are in use."}
                </small>
              </div>
              <div className="teaching-source-actions">
                <button
                  className="button button-purple"
                  onClick={() => setModal("content-upload")}
                >
                  <Upload size={15} />
                  {teachingFile
                    ? "Replace teaching content"
                    : "Upload teaching content"}
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={sourceOnly}
                    disabled={!teachingFile}
                    onChange={(e) => changeFileOnly(e.target.checked)}
                  />{" "}
                  Teach only from this file
                </label>
                {teachingFile && (
                  <button
                    className="text-button"
                    onClick={() => {
                      changeFileOnly(false);
                      workspaceStorage.removeItem("sbud-teaching-file");
                      setTeachingFile(null);
                      notify(
                        "Teaching content removed. Your original syllabus is unchanged.",
                      );
                    }}
                  >
                    Remove teaching content
                  </button>
                )}
              </div>
            </section>
          )}
          {page === "dashboard" && (
            <>
              <section className="page-heading">
                <div>
                  <div className="greeting">
                    A GOOD DAY TO GROW <span>✳</span>
                  </div>
                  <h1>
                    Hey, {name}. Let’s get curious{" "}
                    <span className="wave" aria-label="hello">
                      <svg
                        viewBox="0 0 32 32"
                        width="28"
                        height="28"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="m10 17-3-6c-1-2 2-4 3-2l4 5-5-9c-1-2 2-4 3-2l5 9-3-10c0-2 3-3 4-1l3 11-1-8c0-2 3-3 4-1l2 11 1-3c1-2 4-1 3 1l-3 10c-2 6-7 9-12 6-3-2-5-5-6-8l-3-4c-1-2 1-4 3-2l3 3Z"
                          fill="#EFCE8D"
                          stroke="#D5AC68"
                          strokeWidth=".8"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M5 4 3 2M3 9H1m25 15 3 1m-5 3 2 2"
                          stroke="#B9A4D0"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  </h1>
                  <p>
                    Big dreams start with little “aha!” moments. Let’s find
                    yours.
                  </p>
                </div>
                <button
                  className="button button-white date-button"
                  onClick={() => setModal("focus")}
                >
                  <CalendarDays size={16} />
                  {new Date().toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                  })}
                  <span className="date-dot" />
                  Let’s focus
                </button>
              </section>
              <div className="hero-grid">
                <TutorShowcase
                  tutor={tutor}
                  speech={speech}
                  onStart={() => startTopic(activeTopic)}
                  onChoose={() => navigate("tutors")}
                  onModels={openModels}
                  modelName={selectedModel?.name}
                />
                <section className="daily-card">
                  <div className="daily-card-top">
                    <span className="icon-tile">
                      <Target size={20} />
                    </span>
                    <span className="tiny-pill">ONE DAY AT A TIME</span>
                  </div>
                  <h3>
                    A little progress,
                    <br />
                    every day.
                  </h3>
                  <p>
                    Show up for yourself.
                    <br />
                    We’ll take it from there.
                  </p>
                  <div className="goal-label">
                    <span>Today’s study goal</span>
                    <strong>
                      {Math.floor(todaySeconds / 60)} <span>/ 30 min</span>
                    </strong>
                  </div>
                  <div className="progress-track">
                    <span style={{ width: `${dailyPercent}%` }} />
                  </div>
                  <div className="goal-caption">
                    <span>
                      {dailyPercent > 0
                        ? `${dailyPercent}% of your daily goal. Keep growing!`
                        : "Your future self is cheering you on."}
                    </span>
                    <Sparkles size={13} />
                  </div>
                  <button
                    className="button button-white focus-button"
                    onClick={() => setModal("focus")}
                  >
                    <Play size={14} fill="currentColor" />
                    {focusRunning
                      ? `Focus in progress · ${formatTime(focusSeconds)}`
                      : "Find my focus"}
                    <ArrowUpRight size={15} />
                  </button>
                </section>
              </div>

              <section className="dashboard-cast-section">
                <div className="section-heading">
                  <div>
                    <span className="studio-kicker">
                      CHOOSE YOUR LEARNING ENERGY
                    </span>
                    <h2>
                      Meet your new favorite teacher.
                      <span className="heading-spark">✧</span>
                    </h2>
                    <p>
                      Same syllabus. Very different personalities. Which one’s
                      your vibe?
                    </p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => navigate("tutors")}
                  >
                    Meet the whole crew <ArrowRight size={16} />
                  </button>
                </div>
                <TutorCards
                  compact
                  activeTutor={tutor}
                  onSelect={chooseTutor}
                  onPreview={previewTutor}
                  speakingId={speech.speaking ? speech.speakerId : null}
                />
              </section>
              <section className="syllabus-banner">
                <div className="banner-icon">
                  <FileText size={23} />
                  <span>
                    <Plus size={10} />
                  </span>
                </div>
                <div>
                  <h3>Your syllabus. A whole new adventure.</h3>
                  <p>
                    Drop in your syllabus. S-Bud will help you take it from
                    there.
                  </p>
                </div>
                <button
                  className="button button-outline"
                  onClick={() => setModal("upload")}
                >
                  <Upload size={15} />
                  Upload syllabus
                  <ArrowUpRight size={15} />
                </button>
                <div className="banner-decor" aria-hidden="true">
                  ✧
                </div>
              </section>

              <section className="universe-section">
                <div className="section-heading">
                  <div>
                    <h2>
                      Your learning universe{" "}
                      <span className="heading-spark">✧</span>
                    </h2>
                    <p>A little bit of everything. A whole lot to discover.</p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => navigate("syllabus")}
                  >
                    Explore all topics <ArrowRight size={16} />
                  </button>
                </div>
                <div className="filter-row">
                  <div className="filter-tabs">
                    {["All subjects", ...subjects].map((s) => (
                      <button
                        key={s}
                        className={filter === s ? "active" : ""}
                        onClick={() => setFilter(s)}
                      >
                        {s === "All subjects" && <LayoutGrid size={13} />} {s}
                      </button>
                    ))}
                  </div>
                  <span className="sample-label">
                    <span />
                    {syllabus
                      ? "YOUR UPLOADED SYLLABUS"
                      : "A TASTE OF WHAT’S POSSIBLE"}
                  </span>
                </div>
                <div className="topic-grid">
                  {filteredTopics.slice(0, 3).map((topic, i) => (
                    <TopicCard
                      key={topic.id}
                      topic={topic}
                      index={i}
                      complete={progress.completed.includes(topic.id)}
                      onStart={() => startTopic(topic)}
                    />
                  ))}
                </div>
              </section>

              <div className="bottom-grid">
                <section className="how-card">
                  <div className="how-icon">
                    <Headphones size={22} />
                  </div>
                  <div>
                    <h3>Less studying alone. More figuring it out together.</h3>
                    <p>
                      Ask the “silly” question. Hear it a different way. That’s
                      what S-Bud is here for.
                    </p>
                  </div>
                  <button
                    className="round-button"
                    onClick={() => startTopic(activeTopic)}
                    aria-label="Ask S-Bud"
                  >
                    <ArrowUpRight size={20} />
                  </button>
                </section>
                <section className="quote-card">
                  <span className="quote-star">✳</span>
                  <div>
                    <p>
                      “You don’t have to be great to start.
                      <br />
                      But you have to start to be great.”
                    </p>
                    <span>A LITTLE REMINDER FOR TODAY</span>
                  </div>
                </section>
              </div>
              <footer className="page-footer">
                <span>Made for your mind. And your peace of mind.</span>
                <span>
                  <span className="footer-flower">✳</span> A little better,
                  together.
                </span>
              </footer>
            </>
          )}

          {page === "tutors" && (
            <TutorsPage
              tutor={tutor}
              onSelect={chooseTutor}
              onPreview={previewTutor}
              onStart={() => startTopic(activeTopic)}
              speech={speech}
            />
          )}
          {page === "syllabus" && (
            <>
              <PageHeading
                eyebrow="YOUR ROADMAP TO AHA"
                title="Big syllabus. Little steps."
                subtitle="Everything you want to learn, with a friend along the way."
                action={
                  <button
                    className="button button-purple"
                    onClick={() => setModal("upload")}
                  >
                    <Upload size={16} />
                    {syllabus ? "Upload new syllabus" : "Upload syllabus"}
                  </button>
                }
              />
              <section className="syllabus-overview">
                <div className="syllabus-overview-icon">
                  <BookOpen size={28} />
                </div>
                <div>
                  <span className="eyebrow">
                    {syllabus
                      ? "YOUR PERSONAL LEARNING ROADMAP"
                      : "STARTER WORKSPACE · SAMPLE CONTENT"}
                  </span>
                  <h2>{syllabus?.name || "A world of little discoveries"}</h2>
                  <p>
                    {topics.length} topics <span>·</span> {subjects.length}{" "}
                    subject{subjects.length !== 1 ? "s" : ""} <span>·</span>{" "}
                    {completed} explored
                  </p>
                </div>
                <div className="syllabus-completion">
                  <strong>
                    {Math.round((completed / topics.length) * 100)}
                    <span>%</span>
                  </strong>
                  <span>one step closer</span>
                </div>
              </section>
              {!syllabus && (
                <div className="info-note">
                  <Lightbulb size={18} />
                  <span>
                    You’re exploring S-Bud’s starter lessons. Upload your own
                    syllabus to make this space truly yours.
                  </span>
                </div>
              )}
              {syllabus && (
                <div className="info-note">
                  <ShieldCheck size={18} />
                  <span>
                    Your document is saved in this browser.{" "}
                    {aiAvailable
                      ? "Relevant text is shared with the AI provider when you send a question."
                      : sourceOnly
                        ? "File-only mode uses source excerpts, with no outside facts."
                        : "Local mode uses your uploaded excerpts; connect AI for open-ended explanations."}
                  </span>
                  <button
                    className="text-button"
                    onClick={() => setModal("source")}
                  >
                    View source <ArrowUpRight size={14} />
                  </button>
                </div>
              )}
              <div className="syllabus-toolbar">
                <div className="filter-tabs">
                  {["All subjects", ...subjects].map((s) => (
                    <button
                      key={s}
                      className={filter === s ? "active" : ""}
                      onClick={() => setFilter(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <label className="search-input">
                  <Search size={17} />
                  <input
                    placeholder="Find your next topic…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search syllabus"
                  />
                  {query && (
                    <button
                      onClick={() => setQuery("")}
                      aria-label="Clear search"
                    >
                      <X size={14} />
                    </button>
                  )}
                </label>
              </div>
              <div className="topic-grid syllabus-topic-grid">
                {filteredTopics.map((topic, i) => (
                  <TopicCard
                    key={topic.id}
                    topic={topic}
                    index={i}
                    complete={progress.completed.includes(topic.id)}
                    onStart={() => startTopic(topic)}
                  />
                ))}
              </div>
              {!filteredTopics.length && (
                <div className="empty-state">
                  <Search size={34} />
                  <h3>No topics found, just yet.</h3>
                  <p>
                    Try a different search. Your next discovery is in here
                    somewhere.
                  </p>
                  <button
                    className="button button-white"
                    onClick={() => {
                      setQuery("");
                      setFilter("All subjects");
                    }}
                  >
                    Show all topics
                  </button>
                </div>
              )}
            </>
          )}

          {page === "study" && (
            <div className="study-session-bar">
              <button
                className="session-tutor"
                onClick={() => setModal("tutors")}
              >
                <TutorAvatar tutor={tutor} />
                <span>
                  <small>YOUR TEACHING ENERGY</small>
                  <strong>
                    {tutor.name} <span>· {tutor.trait}</span>
                  </strong>
                </span>
                <ChevronDown size={14} />
              </button>
              <button className="session-model" onClick={openModels}>
                <Cpu size={16} />
                <span>{selectedModel?.name || "Local study mode"}</span>
                <ChevronDown size={13} />
              </button>
              <span className="session-reset-note">
                Each tutor, model and source keeps a separate saved chat.
              </span>
            </div>
          )}
          {page === "study" && (
            <StudyRoom
              key={`${activeTopic.id}-${tutor.id}-${effectiveModel}-${sourceOnly}-${syllabus?.uploadedAt || "starter"}`}
              tutor={tutor}
              modelId={effectiveModel}
              modelName={selectedModel?.name}
              onModels={openModels}
              topic={activeTopic}
              topics={topics}
              onTopic={startTopic}
              syllabus={syllabus}
              sourceOnly={sourceOnly}
              speech={speech}
              aiAvailable={aiAvailable}
              requiresConnection={connectionLost}
              completed={progress.completed.includes(activeTopic.id)}
              onComplete={() => markComplete(activeTopic)}
              onQuiz={(correct) =>
                setProgress((p) => ({
                  ...p,
                  quizAnswers: { ...p.quizAnswers, [activeTopic.id]: correct },
                }))
              }
              notify={notify}
            />
          )}
          {page === "flashcards" && (
            <Flashcards
              key={`${sourceOnly}-${syllabus?.uploadedAt || "starter"}`}
              topics={topics}
              progress={progress}
              onReview={(id) =>
                setProgress((p) => ({
                  ...p,
                  reviewed: [...new Set([...p.reviewed, id])],
                }))
              }
            />
          )}
          {page === "progress" && onSave && (
            <section className="progress-save-panel">
              <div>
                <strong>Keep your learning journey</strong>
                <p>{saveState || "Automatic saving is on"}</p>
                <small>
                  Saved under your guest ID on this device. Export a backup to
                  keep a copy elsewhere.
                </small>
              </div>
              <button className="button button-purple" onClick={onSave}>
                Save progress now
              </button>
              <button className="button button-white" onClick={onExport}>
                Export progress backup
              </button>
              <button className="text-button" onClick={onAccount}>
                Restore or manage account
              </button>
            </section>
          )}
          {page === "progress" && (
            <Progress
              topics={topics}
              progress={progress}
              completed={completed}
              onStart={() => startTopic(activeTopic)}
            />
          )}
        </main>
      </div>

      {installState.offline && (
        <div className="offline-ribbon" role="status">
          <WifiOff size={14} />
          You’re offline. Your saved study tools still work; AI needs a
          connection.
        </div>
      )}
      {modal === "tutors" && (
        <Dialog
          title="Pick your teaching energy."
          subtitle="Four personalities. Same commitment to helping you get it."
          onClose={() => setModal(null)}
          className="cast-picker-modal"
        >
          <TutorCards
            activeTutor={tutor}
            onSelect={(value) => {
              chooseTutor(value);
              setModal(null);
            }}
            onPreview={previewTutor}
            speakingId={speech.speaking ? speech.speakerId : null}
          />
        </Dialog>
      )}
      {modal === "models" && (
        <Dialog
          title="Your AI studio"
          onClose={closeModels}
          className="model-modal"
        >
          <ModelPanel
            status={aiStatus}
            selectedModel={effectiveModel}
            onModel={chooseModel}
            onStatus={setAiStatus}
            onClose={closeModels}
            notify={notify}
          />
        </Dialog>
      )}
      {modal === "install" && (
        <Dialog
          title="Make room for your study crew."
          onClose={() => setModal(null)}
          className="install-modal"
        >
          <InstallApp installState={installState} />
        </Dialog>
      )}
      {modal === "upload" && (
        <UploadDialog onClose={() => setModal(null)} onUpload={onUpload} />
      )}
      {modal === "content-upload" && (
        <UploadDialog
          teachingContent
          onClose={() => setModal(null)}
          onUpload={onContentUpload}
        />
      )}
      {modal === "source" && (
        <Dialog
          title="Your source material"
          subtitle={syllabus?.name}
          onClose={() => setModal(null)}
          className="source-modal"
        >
          <pre className="source-text">{syllabus?.text}</pre>
        </Dialog>
      )}
      {modal === "focus" && (
        <Dialog
          title={
            focusFinished ? "Look at you grow." : "A little space to focus."
          }
          subtitle={
            focusFinished
              ? "That was time well spent. Take a breath. You earned it."
              : "One thing at a time. S-Bud will keep you company."
          }
          onClose={() => setModal(null)}
          className="focus-modal"
        >
          <div className="focus-duration">
            {[15, 25, 45].map((n) => (
              <button
                key={n}
                disabled={focusRunning}
                className={focusDuration === n ? "active" : ""}
                onClick={() => {
                  setFocusDuration(n);
                  setFocusSeconds(n * 60);
                  setFocusFinished(false);
                }}
              >
                {n} minutes
              </button>
            ))}
          </div>
          <div className={`focus-clock ${focusRunning ? "running" : ""}`}>
            <Buddy mini />
            <strong>
              {focusFinished ? "You did it!" : formatTime(focusSeconds)}
            </strong>
            <span>
              {focusRunning
                ? "You’re doing a beautiful thing for your mind."
                : focusFinished
                  ? "Tiny steps add up to big things."
                  : "Ready when you are."}
            </span>
          </div>
          <div className="focus-actions">
            <button
              className="icon-btn"
              aria-label="Reset focus timer"
              onClick={() => {
                setFocusRunning(false);
                setFocusSeconds(focusDuration * 60);
                setFocusFinished(false);
              }}
            >
              <RotateCcw size={20} />
            </button>
            <button
              className="button button-purple"
              onClick={() => {
                if (focusFinished) {
                  setFocusSeconds(focusDuration * 60);
                  setFocusFinished(false);
                }
                setFocusRunning(!focusRunning);
              }}
            >
              {focusRunning ? (
                <Pause size={17} />
              ) : (
                <Play size={17} fill="currentColor" />
              )}
              {focusRunning
                ? "Take a pause"
                : focusFinished
                  ? "Another little session"
                  : "Let’s do this"}
            </button>
          </div>
          <p className="privacy-note">
            <Coffee size={14} /> Your timer keeps going while you explore the
            app.
          </p>
        </Dialog>
      )}
      {modal === "settings" && (
        <SettingsDialog
          name={name}
          setName={(n) => {
            setName(n);
            workspaceStorage.setItem("sbud-name", JSON.stringify(n));
          }}
          speech={speech}
          aiAvailable={aiAvailable}
          onModels={openModels}
          onInstall={() => setModal("install")}
          onClose={() => setModal(null)}
          onReset={() => {
            workspaceStorage.removeItem("sbud-syllabus");
            workspaceStorage.removeItem("sbud-progress");
            workspaceStorage.removeItem("sbud-chats");
            workspaceStorage.removeItem("sbud-teaching-file");
            workspaceStorage.removeItem("sbud-file-only");
            setTeachingFile(null);
            setFileOnly(false);
            setSyllabus(null);
            setProgress(DEFAULT_PROGRESS);
            setActiveTopicId(null);
            setFilter("All subjects");
            setModal(null);
            navigate("dashboard");
            notify("A fresh little start. Your workspace has been reset.");
          }}
          notify={notify}
        />
      )}
      {focusRunning && modal !== "focus" && (
        <button className="floating-timer" onClick={() => setModal("focus")}>
          <span className="pulse-dot" />
          <Clock3 size={16} />
          <strong>{formatTime(focusSeconds)}</strong>
          <span>In your focus era</span>
          <ChevronUpIcon />
        </button>
      )}
      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={19} />
          <span>{toast}</span>
          <button
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

function ChevronUpIcon() {
  return <ChevronDown size={15} style={{ transform: "rotate(180deg)" }} />;
}
function PageHeading({ eyebrow, title, subtitle, action }) {
  return (
    <section className="page-heading">
      <div>
        <div className="greeting">
          {eyebrow} <span>✳</span>
        </div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </section>
  );
}
function TopicCard({ topic, index, complete, onStart }) {
  return (
    <article className={`topic-card ${topic.color}`}>
      <div className="topic-card-top">
        <div className="subject-icon">
          <SubjectIcon type={topic.icon} />
          <span className="icon-spark spark-one">✦</span>
          <span className="icon-spark spark-two">✧</span>
        </div>
        <span className="subject-tag">{topic.subject}</span>
        <button
          className="topic-more"
          onClick={onStart}
          aria-label={`Open ${topic.title}`}
        >
          <ArrowUpRight size={17} />
        </button>
      </div>
      <div className="topic-card-body">
        <span className="topic-chapter">
          {topic.uploaded
            ? "YOUR ROADMAP"
            : `CHAPTER ${String(index + 1).padStart(2, "0")}`}{" "}
          <span>·</span> {topic.level}
        </span>
        <h3>
          <button onClick={onStart}>{topic.title}</button>
        </h3>
        <p>{topic.description}</p>
      </div>
      <div className="topic-card-footer">
        <span>
          {complete ? <CheckCircle2 size={13} /> : <Clock3 size={13} />}{" "}
          {complete
            ? "Feeling a little wiser"
            : `${topic.duration} min of discovery`}
        </span>
        <button onClick={onStart}>
          {complete ? "Revisit" : "Let’s explore"} <ArrowRight size={14} />
        </button>
      </div>
    </article>
  );
}

function UploadDialog({ onClose, onUpload, teachingContent = false }) {
  const [tab, setTab] = useState("file");
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);
  const select = (f) => {
    setError("");
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) {
      setError("Let’s keep it under 8 MB. Try a shorter document.");
      return;
    }
    if (!/\.(pdf|docx|txt|md)$/i.test(f.name)) {
      setError("Please choose a PDF, DOCX, TXT, or Markdown file.");
      return;
    }
    setFile(f);
  };
  const process = async () => {
    setBusy(true);
    setError("");
    try {
      let content = text;
      if (tab === "file") {
        if (!file) throw new Error("Choose your syllabus first.");
        if (/\.pdf$/i.test(file.name)) {
          const pdfjs = await import("pdfjs-dist");
          pdfjs.GlobalWorkerOptions.workerSrc = new URL(
            "pdfjs-dist/build/pdf.worker.min.mjs",
            import.meta.url,
          ).href;
          const pdf = await pdfjs.getDocument({
            data: await file.arrayBuffer(),
          }).promise;
          if (pdf.numPages > 100)
            throw new Error(
              "That’s a big adventure! Please upload 100 pages or fewer.",
            );
          const pages = [];
          for (let n = 1; n <= pdf.numPages; n++) {
            const page = await pdf.getPage(n);
            const data = await page.getTextContent();
            let pageText = "";
            let lastY = null;
            for (const item of data.items) {
              if (!("str" in item)) continue;
              const y = item.transform?.[5];
              if (lastY !== null && Math.abs(y - lastY) > 4) pageText += "\n";
              pageText += item.str + (item.hasEOL ? "\n" : " ");
              lastY = y;
            }
            pages.push(pageText);
          }
          content = pages.join("\n\n");
        } else if (/\.docx$/i.test(file.name)) {
          const mammoth = await import("mammoth/mammoth.browser");
          const result = await (mammoth.default || mammoth).extractRawText({
            arrayBuffer: await file.arrayBuffer(),
          });
          content = result.value;
        } else content = await file.text();
      }
      if (content.length > 180000)
        throw new Error(
          "Try a shorter document (under 180,000 text characters), so S-Bud can keep things focused.",
        );
      const result = (teachingContent ? parseTeachingContent : parseSyllabus)(
        content,
        tab === "file"
          ? file.name
          : teachingContent
            ? "My pasted teaching content"
            : "My pasted syllabus",
      );
      onUpload(result);
    } catch (e) {
      setError(
        e.message?.includes("Invalid PDF")
          ? "This PDF couldn’t be read. Try another file or paste the syllabus text."
          : e.message ||
              "We couldn’t read that file. Try pasting the text instead.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={
        teachingContent
          ? "Upload teaching content"
          : "Your syllabus. Our starting point."
      }
      subtitle={
        teachingContent
          ? "Optional: keep your syllabus, and teach only from this content file."
          : "Bring your curriculum. We’ll turn it into little adventures."
      }
      onClose={busy ? () => {} : onClose}
      className="upload-modal"
    >
      <div className="segmented-control">
        <button
          className={tab === "file" ? "active" : ""}
          disabled={busy}
          onClick={() => {
            setTab("file");
            setError("");
          }}
        >
          <Upload size={16} />
          Upload a file
        </button>
        <button
          className={tab === "paste" ? "active" : ""}
          disabled={busy}
          onClick={() => {
            setTab("paste");
            setError("");
          }}
        >
          <FileText size={16} />
          Paste text
        </button>
      </div>
      {tab === "file" ? (
        <>
          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            accept=".pdf,.docx,.txt,.md"
            onChange={(e) => select(e.target.files[0])}
            disabled={busy}
          />
          <button
            disabled={busy}
            className={`drop-zone ${dragging ? "dragging" : ""} ${file ? "has-file" : ""}`}
            onClick={() => inputRef.current.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (!busy) select(e.dataTransfer.files[0]);
            }}
          >
            <span className="upload-cloud">
              {file ? <FileText size={29} /> : <Upload size={29} />}
            </span>
            <strong>{file ? file.name : "Drop a little knowledge here"}</strong>
            <span>
              {file ? (
                `${(file.size / 1024).toFixed(1)} KB · Click to choose another file`
              ) : (
                <>
                  {teachingContent
                    ? "Drag your teaching content in, or "
                    : "Drag your syllabus in, or "}
                  <u>browse files</u>
                </>
              )}
            </span>
            <small>PDF, Word, TXT, or Markdown · up to 8 MB</small>
          </button>
        </>
      ) : (
        <textarea
          className="paste-textarea"
          placeholder={
            "Paste your syllabus or study notes here…\n\nChapter 1: The living world\nPhotosynthesis is the process…\n\nChapter 2: Atoms and molecules"
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={180000}
          disabled={busy}
          aria-label={
            teachingContent ? "Teaching content text" : "Syllabus text"
          }
        />
      )}
      <div className="upload-tip">
        <Lightbulb size={18} />
        <p>
          <strong>A little tip</strong>Clear chapter headings help S-Bud find
          your topics. Include detailed notes for richer local lessons. Scanned
          PDFs need text recognition first.
        </p>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="button button-purple full-width"
        disabled={busy || (tab === "file" ? !file : text.trim().length < 30)}
        onClick={process}
      >
        {busy ? (
          <>
            <LoaderCircle size={17} className="spin" />
            Finding your learning adventures…
          </>
        ) : (
          <>
            <Sparkles size={17} />
            {teachingContent
              ? "Use as teaching content"
              : "Make it my learning space"}
            <ArrowRight size={17} />
          </>
        )}
      </button>
      <p className="privacy-note">
        <ShieldCheck size={13} />
        Parsed in your browser. No account needed.
      </p>
    </Dialog>
  );
}

function StudyRoom({
  tutor,
  modelId,
  modelName,
  onModels,
  topic,
  topics,
  onTopic,
  syllabus,
  sourceOnly = false,
  speech,
  aiAvailable,
  requiresConnection = false,
  completed,
  onComplete,
  onQuiz,
  notify,
}) {
  const historyId = chatIdentity({
    tutorId: tutor.id,
    modelId,
    topicId: topic.id,
    sourceOnly,
    text: syllabus?.text || "starter",
  });
  const greeting = {
    role: "assistant",
    content: tutor.greeting(topic.title.toLowerCase()),
  };
  const [messages, setMessages] = useState(
    () => loadChat(historyId) || [greeting],
  );
  const [chatError, setChatError] = useState("");
  const [lastRequest, setLastRequest] = useState(null);
  const [replyMeta, setReplyMeta] = useState(null);
  useEffect(() => {
    try {
      saveChat(historyId, topic.title, messages);
    } catch {
      notify(
        "Chat history could not be saved. Export your conversation before leaving.",
      );
    }
  }, [messages, historyId]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [answer, setAnswer] = useState(null);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [topicMenu, setTopicMenu] = useState(false);
  const chatRef = useRef(null);
  const recognitionRef = useRef(null);
  const pendingRef = useRef(null);
  useEffect(() => {
    chatRef.current?.scrollTo({
      top: chatRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, busy]);
  useEffect(
    () => () => {
      recognitionRef.current?.abort();
      pendingRef.current?.abort();
    },
    [],
  );
  const send = async (text = input, retry = false) => {
    if (!text.trim() || busy) return;
    if (requiresConnection) {
      onModels();
      notify(
        "Reconnect your selected AI, or choose Local study mode explicitly.",
      );
      return;
    }
    const content = text.trim().slice(0, 4000);
    const next =
      retry && lastRequest
        ? lastRequest
        : [...messages, { role: "user", content }];
    setLastRequest(next);
    setChatError("");
    setReplyMeta(null);
    setInput("");
    setMessages(next);
    setBusy(true);
    const controller = new AbortController();
    pendingRef.current = controller;
    try {
      let reply;
      if (aiAvailable) {
        const response = await fetch("/api/chat", {
          method: "POST",
          signal: AbortSignal.any([
            controller.signal,
            AbortSignal.timeout(55000),
          ]),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: next
              .slice(-20)
              .map((m) => ({
                role: m.role,
                content: m.content.slice(0, 6000),
              })),
            tutorId: tutor.id,
            modelId,
            topic: topic.title,
            context: buildStudyContext(content, topic, syllabus, {
              sourceOnly,
            }),
            sourceOnly,
          }),
        });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || "Something went wrong. Try again.");
        if (typeof data.reply !== "string" || !data.reply.trim())
          throw new Error(
            "The server returned an empty answer. Try another model or test this connection in AI settings.",
          );
        reply = data.reply;
        setReplyMeta({
          model: data.model || modelName,
          latencyMs: data.latencyMs,
          usage: data.usage,
          truncated: ["length", "MAX_TOKENS", "max_tokens"].includes(
            data.finishReason,
          ),
        });
      } else {
        await new Promise((r) => setTimeout(r, 650));
        if (controller.signal.aborted) return;
        reply = sourceOnly
          ? fileOnlyReply(content, topic, syllabus)
          : localTutorReply(
              content,
              topic,
              syllabus,
              tutor,
              localReply(content, topic, syllabus),
            );
      }
      if (controller.signal.aborted) return;
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
      if (autoSpeak) speech.speak(reply, tutor);
    } catch (e) {
      if (pendingRef.current !== controller) return;
      setChatError(
        controller.signal.aborted
          ? "Response stopped. You can retry the same question."
          : e.name === "TimeoutError"
            ? "This request timed out. Test the connection or retry your question."
            : e.message,
      );
    } finally {
      if (pendingRef.current === controller) {
        pendingRef.current = null;
        setBusy(false);
      }
    }
  };
  const stopResponse = () => {
    pendingRef.current?.abort();
    setChatError("Response stopped. You can retry the same question.");
  };
  const exportChat = () => {
    const text =
      `# ${topic.title}\nTutor: ${tutor.name} · Model: ${modelName || "Local study mode"}\n\n` +
      messages
        .map(
          (m) => `## ${m.role === "user" ? "You" : tutor.name}\n\n${m.content}`,
        )
        .join("\n\n");
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/markdown;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "sbud-conversation.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const Recognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      notify(
        "Voice input works in Chrome or Edge. You can type your question here instead.",
      );
      return;
    }
    const recognition = new Recognition();
    recognitionRef.current = recognition;
    recognition.lang = "en-US";
    recognition.interimResults = true;
    recognition.onresult = (event) =>
      setInput(
        Array.from(event.results)
          .map((r) => r[0].transcript)
          .join(" "),
      );
    recognition.onend = () => setListening(false);
    recognition.onerror = (event) => {
      setListening(false);
      notify(
        event.error === "not-allowed"
          ? "Allow microphone access in your browser to talk to S-Bud."
          : "Voice input couldn’t connect. Try typing your question.",
      );
    };
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      notify("Microphone couldn’t start. Please try again.");
    }
  };
  const lessonText = tutorNarration(topic, tutor);
  return (
    <>
      <div className="study-page-heading">
        <div>
          <span className="greeting">
            YOUR CURIOSITY, GOOD COMPANY <span>✳</span>
          </span>
          <h1>Let’s figure it out. Together.</h1>
        </div>
        <div className="topic-select-wrap">
          <button
            className="button button-white topic-select"
            onClick={() => setTopicMenu(!topicMenu)}
          >
            <SubjectIcon type={topic.icon} size={17} />
            <span>{topic.title}</span>
            <ChevronDown size={15} />
          </button>
          {topicMenu && (
            <div className="topic-menu">
              {topics.map((t) => (
                <button
                  className={t.id === topic.id ? "active" : ""}
                  key={t.id}
                  onClick={() => {
                    onTopic(t);
                    setTopicMenu(false);
                  }}
                >
                  <SubjectIcon type={t.icon} size={16} />
                  <span>{t.title}</span>
                  {t.id === topic.id && <Check size={14} />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="study-layout">
        <section className="lesson-panel">
          <div className={`lesson-cover ${topic.color}`}>
            <div>
              <span className="subject-tag">{topic.subject}</span>
              <h2>{topic.title}</h2>
              <p>
                <Clock3 size={14} />
                {topic.duration} min <span>·</span> One little step at a time
              </p>
            </div>
            <SubjectIcon type={topic.icon} size={86} />
          </div>
          <div className="lesson-content">
            <div className="lesson-intro">
              <span className="lesson-overline">
                <Sparkles size={14} />
                {topic.uploaded
                  ? sourceOnly
                    ? "TEACHING FILE ONLY"
                    : "FROM YOUR LEARNING ROADMAP"
                  : "LET’S MAKE IT CLICK"}
              </span>
              <p>{topic.intro}</p>
              <button
                className="listen-lesson"
                onClick={() =>
                  speech.speaking
                    ? speech.stop()
                    : speech.supported
                      ? speech.speak(lessonText, tutor)
                      : notify(
                          "Speech isn’t available in this browser. Try Chrome, Edge, or Safari.",
                        )
                }
                disabled={!speech.supported}
              >
                {speech.speaking ? (
                  <VolumeX size={16} />
                ) : (
                  <Headphones size={16} />
                )}{" "}
                {speech.speaking ? "Stop reading" : "Listen to this lesson"}
                <span>
                  {speech.speaking ? (
                    <span className="sound-bars">
                      <i />
                      <i />
                      <i />
                    </span>
                  ) : (
                    "A little easier on the ears"
                  )}
                </span>
              </button>
            </div>
            <div className="lesson-points">
              {topic.points.map((p, i) => (
                <div className="lesson-point" key={i}>
                  <span className="point-number">0{i + 1}</span>
                  <div>
                    <h3>{p.title}</h3>
                    <p>{p.text}</p>
                  </div>
                </div>
              ))}
            </div>
            {topic.equation && (
              <div className="equation-box">
                <span>THE LITTLE THING TO REMEMBER</span>
                <strong>{topic.equation}</strong>
              </div>
            )}
            {topic.analogy && (
              <div className="analogy-box">
                <span className="analogy-icon">
                  <Lightbulb size={20} />
                </span>
                <div>
                  <h3>Think of it this way…</h3>
                  <p>{topic.analogy}</p>
                </div>
              </div>
            )}
            {topic.uploaded && (
              <div className="source-label">
                <FileText size={13} />
                Source: {topic.source}
                {!topic.flashcards.length && " · Topic outline only"}
              </div>
            )}
            {topic.quiz && (
              <div className="quiz-box">
                <div className="quiz-heading">
                  <span>
                    <WandSparkles size={16} /> A little brain stretch
                  </span>
                  <span>QUICK CHECK</span>
                </div>
                <h3>{topic.quiz.question}</h3>
                <div className="quiz-options">
                  {topic.quiz.options.map((option, i) => (
                    <button
                      key={option}
                      disabled={answer !== null}
                      className={`${answer !== null && i === topic.quiz.answer ? "correct" : ""} ${answer === i && i !== topic.quiz.answer ? "incorrect" : ""}`}
                      onClick={() => {
                        setAnswer(i);
                        onQuiz(i === topic.quiz.answer);
                      }}
                    >
                      <span>{String.fromCharCode(65 + i)}</span>
                      {option}
                      {answer !== null && i === topic.quiz.answer && (
                        <CheckCircle2 size={17} />
                      )}
                    </button>
                  ))}
                </div>
                {answer !== null && (
                  <div
                    className={`quiz-result ${answer === topic.quiz.answer ? "success" : ""}`}
                  >
                    <strong>
                      {answer === topic.quiz.answer
                        ? "That’s an aha moment! ✦"
                        : "A little mistake. A little learning."}
                    </strong>
                    <p>
                      {answer === topic.quiz.answer
                        ? topic.quiz.explanation
                        : `The answer is ${topic.quiz.options[topic.quiz.answer].toLowerCase()}. ${topic.quiz.explanation.replace(/^(Exactly! |Nice work! )/, "")}`}
                    </p>
                    <button
                      className="text-button"
                      onClick={() => setAnswer(null)}
                    >
                      Try again <RotateCcw size={12} />
                    </button>
                  </div>
                )}
              </div>
            )}
            <button
              className={`button full-width ${completed ? "button-complete" : "button-purple"}`}
              disabled={completed}
              onClick={onComplete}
            >
              <CheckCircle2 size={17} />
              {completed
                ? "Another little discovery, made."
                : "I’ve got this · Mark as explored"}
            </button>
          </div>
        </section>
        <aside className="chat-panel">
          <div className="chat-buddy-header">
            <div className="chat-buddy-art">
              <TutorAvatar
                tutor={tutor}
                speaking={speech.speaking && speech.speakerId === tutor.id}
              />
            </div>
            <div>
              <h2>
                Your tutor, {tutor.name} <span>{tutor.symbol}</span>
              </h2>
              <p>
                <span className="online-dot" />
                {speech.speaking
                  ? "A little wisdom, coming right up…"
                  : `${tutor.trait} energy · ${tutor.bestFor}`}
              </p>
            </div>
            <button
              className={`icon-btn ${autoSpeak ? "voice-on" : ""}`}
              aria-label={
                autoSpeak ? "Disable spoken replies" : "Enable spoken replies"
              }
              title="Automatically read replies aloud"
              onClick={() => {
                if (!speech.supported)
                  return notify("Speech is not available in this browser.");
                setAutoSpeak(!autoSpeak);
                if (autoSpeak) speech.stop();
              }}
            >
              {autoSpeak ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
          <button
            className="chat-mode"
            onClick={onModels}
            title="Change or connect an AI model"
          >
            <span />
            {aiAvailable
              ? `${modelName.toUpperCase()} · ${tutor.name.toUpperCase()}'S PERSONALITY`
              : `LOCAL STUDY MODE · ${tutor.trait.toUpperCase()} ENERGY`}
            <HelpCircle
              size={12}
              aria-label="Local mode uses curated lessons and uploaded excerpts"
            />
          </button>
          <div className="chat-tools">
            <span>Auto-saved with your guest profile · last 8 chats</span>
            <button
              onClick={exportChat}
              title="Downloads readable study content; keep it private"
            >
              Export chat
            </button>
            <button
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Clear this conversation? Export it first if you want to keep a copy.",
                  )
                ) {
                  setMessages([greeting]);
                  setChatError("");
                  setLastRequest(null);
                  setReplyMeta(null);
                  speech.stop();
                }
              }}
            >
              Clear chat
            </button>
          </div>
          <div className="chat-messages" ref={chatRef} aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`message ${m.role}`}>
                {m.role === "assistant" && (
                  <span
                    className="message-avatar"
                    style={{ background: tutor.light, color: tutor.dark }}
                  >
                    {tutor.symbol}
                  </span>
                )}
                <div>
                  <div className="message-text">
                    {m.role === "assistant" && !sourceOnly ? (
                      <React.Suspense fallback={m.content}>
                        <ChatContent>{m.content}</ChatContent>
                      </React.Suspense>
                    ) : (
                      m.content
                    )}
                  </div>
                  {m.role === "assistant" && (
                    <button
                      className="message-speak"
                      onClick={() =>
                        speech.speaking
                          ? speech.stop()
                          : speech.supported
                            ? speech.speak(m.content, tutor)
                            : notify(
                                "Try Chrome, Edge, or Safari to hear S-Bud.",
                              )
                      }
                      aria-label={
                        speech.speaking
                          ? "Stop speaking"
                          : "Read this message aloud"
                      }
                    >
                      {speech.speaking ? (
                        <VolumeX size={12} />
                      ) : (
                        <Volume2 size={12} />
                      )}{" "}
                      {i === 0 ? "Your study sidekick" : "Hear it from S-Bud"}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="message assistant">
                <span
                  className="message-avatar"
                  style={{ background: tutor.light, color: tutor.dark }}
                >
                  {tutor.symbol}
                </span>
                <div className="thinking-dots">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            )}
          </div>
          <div className="chat-bottom">
            {messages.length < 4 && (
              <div className="prompt-chips">
                {["Break it down", "Give me an example", "Quiz me!"].map(
                  (p) => (
                    <button
                      key={p}
                      disabled={busy}
                      onClick={() =>
                        send(
                          p === "Break it down"
                            ? `Explain ${topic.title} in small steps`
                            : p,
                        )
                      }
                    >
                      {p}
                      <ArrowUpRight size={12} />
                    </button>
                  ),
                )}
              </div>
            )}
            {chatError && (
              <div className="chat-error" role="alert">
                <p>{chatError}</p>
                <button
                  disabled={busy || !lastRequest}
                  onClick={() =>
                    send(lastRequest?.at(-1)?.content || "Retry", true)
                  }
                >
                  Retry last question
                </button>
                <button onClick={onModels}>AI settings</button>
              </div>
            )}
            {replyMeta && (
              <p className="chat-reply-meta">
                {replyMeta.model}
                {Number.isFinite(replyMeta.latencyMs)
                  ? ` · ${(replyMeta.latencyMs / 1000).toFixed(1)}s`
                  : ""}
                {Number.isFinite(replyMeta.usage?.outputTokens)
                  ? ` · ${replyMeta.usage.outputTokens} output tokens`
                  : ""}
                {replyMeta.truncated
                  ? " · Answer reached its output limit; ask to continue."
                  : ""}
              </p>
            )}
            {busy && (
              <button className="chat-stop" onClick={stopResponse}>
                Stop response
              </button>
            )}
            <form
              className="chat-input"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <textarea
                aria-label="Ask S-Bud a question"
                placeholder={
                  listening ? "I’m listening…" : "No question is too little…"
                }
                value={input}
                maxLength={4000}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                rows={2}
              />
              <div>
                <span>Ask. Wonder. Repeat.</span>
                <button
                  type="button"
                  className={`icon-btn ${listening ? "listening" : ""}`}
                  onClick={toggleMic}
                  aria-label={listening ? "Stop voice input" : "Talk to S-Bud"}
                >
                  {listening ? <MicOff size={17} /> : <Mic size={17} />}
                </button>
                <button
                  className="send-button"
                  type="submit"
                  aria-label="Send message"
                  disabled={!input.trim() || busy}
                >
                  {busy ? (
                    <LoaderCircle className="spin" size={16} />
                  ) : (
                    <ArrowRight size={17} />
                  )}
                </button>
              </div>
            </form>
            <p className="chat-disclaimer">
              {sourceOnly
                ? "File-only: exact source excerpts or an honest missing-answer notice. No outside facts."
                : aiAvailable
                  ? "Even buddies make mistakes. Check important facts."
                  : "Built-in lessons & source excerpts. AI is optional."}
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

function Flashcards({ topics, progress, onReview }) {
  const [selected, setSelected] = useState("all");
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [finished, setFinished] = useState(false);
  const cards = useMemo(
    () =>
      topics
        .filter((t) => selected === "all" || selected === t.id)
        .flatMap((t) =>
          t.flashcards.map((c, i) => ({
            id: `${t.id}-${i}`,
            front: c[0],
            back: c[1],
            topic: t.title,
            subject: t.subject,
            color: t.color,
          })),
        ),
    [topics, selected],
  );
  const card = cards[index];
  const next = (known) => {
    if (known) onReview(card.id);
    if (index === cards.length - 1) setFinished(true);
    else {
      setIndex((i) => i + 1);
      setFlipped(false);
    }
  };
  const restart = () => {
    setIndex(0);
    setFlipped(false);
    setFinished(false);
  };
  return (
    <>
      <PageHeading
        eyebrow="A LITTLE RECALL GOES A LONG WAY"
        title="Small cards. Growing confidence."
        subtitle="Flip a card. Make a connection. Surprise yourself."
      />
      <div className="flashcard-toolbar">
        <span>
          <Layers size={17} />
          {cards.length} little opportunities to remember
        </span>
        <select
          aria-label="Choose flashcard topic"
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            restart();
          }}
        >
          <option value="all">All topics</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </div>
      {!cards.length ? (
        <div className="empty-state">
          <Layers size={38} />
          <h3>A little more detail, a lot more recall.</h3>
          <p>
            Your syllabus lists topics but no detailed notes for flashcards.
            <br />
            Upload study notes with explanations to create source-based cards.
          </p>
        </div>
      ) : finished ? (
        <div className="flashcard-finished">
          <span className="completion-icon">
            <Trophy size={38} />
          </span>
          <span className="eyebrow">LOOK AT YOU GROW</span>
          <h2>That’s a little wiser.</h2>
          <p>
            You made it through {cards.length} cards. Every attempt helps it
            stick.
          </p>
          <div className="review-summary">
            <strong>
              {cards.filter((c) => progress.reviewed.includes(c.id)).length}
              <span>cards feeling familiar</span>
            </strong>
          </div>
          <button className="button button-purple" onClick={restart}>
            <RotateCcw size={16} />
            One more little round
          </button>
        </div>
      ) : (
        <div className="flashcard-workspace">
          <div className="flashcard-topline">
            <span>
              CARD {String(index + 1).padStart(2, "0")} OF{" "}
              {String(cards.length).padStart(2, "0")}
            </span>
            <span>{card.topic}</span>
          </div>
          <button
            className={`flashcard ${card.color} ${flipped ? "flipped" : ""}`}
            onClick={() => setFlipped(!flipped)}
            aria-label={
              flipped ? "Show question" : "Flip card to reveal answer"
            }
          >
            <span className="flashcard-label">
              {flipped ? "A LITTLE AHA MOMENT" : "LET’S SEE WHAT STUCK"}
            </span>
            <span className="flashcard-decoration">✧</span>
            <h2>{flipped ? card.back : card.front}</h2>
            <span className="flip-hint">
              <RotateCcw size={14} />
              {flipped
                ? "Click to see the question"
                : "A little tap to reveal the answer"}
            </span>
          </button>
          <div className="card-position-dots">
            {cards.slice(0, 24).map((c, i) => (
              <span
                key={c.id}
                className={i === index ? "active" : i < index ? "done" : ""}
              />
            ))}
          </div>
          <div className="flashcard-actions">
            <button className="button button-white" onClick={() => next(false)}>
              <RotateCcw size={16} />
              Let’s revisit this
            </button>
            <button
              className="button button-purple"
              disabled={!flipped}
              onClick={() => next(true)}
            >
              <Check size={17} />
              I’ve got this
            </button>
          </div>
          <p className="flashcard-footnote">
            Not remembering yet isn’t failing. It’s where learning starts.
          </p>
        </div>
      )}
    </>
  );
}

function Progress({ topics, progress, completed, onStart }) {
  const totalCards = topics.reduce((a, t) => a + t.flashcards.length, 0);
  const currentCardIds = new Set(
    topics.flatMap((t) => t.flashcards.map((_, i) => `${t.id}-${i}`)),
  );
  const reviewed = progress.reviewed.filter((id) =>
    currentCardIds.has(id),
  ).length;
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - 6 + i);
    return {
      key: date.toISOString().slice(0, 10),
      label: date.toLocaleDateString("en", { weekday: "short" }),
      minutes: Math.floor(
        (progress.dailySeconds[date.toISOString().slice(0, 10)] || 0) / 60,
      ),
    };
  });
  const max = Math.max(30, ...days.map((d) => d.minutes));
  return (
    <>
      <PageHeading
        eyebrow="EVERY LITTLE STEP COUNTS"
        title="Look at you grow."
        subtitle="Not a race. Just a little more you, every day."
        action={
          <span className="progress-week-pill">
            <CalendarDays size={15} />
            Your learning journey
          </span>
        }
      />
      <div className="stats-grid">
        {[
          {
            icon: BookOpen,
            value: completed,
            label: "topics explored",
            sub: `of ${topics.length} little adventures`,
            color: "mint",
          },
          {
            icon: Clock3,
            value: Math.floor(progress.seconds / 60),
            label: "minutes of focus",
            sub: "time you made for yourself",
            color: "lavender",
          },
          {
            icon: Layers,
            value: reviewed,
            label: "cards feeling familiar",
            sub: `of ${totalCards} discoveries`,
            color: "peach",
          },
          {
            icon: Target,
            value: progress.sessions,
            label: "focus sessions finished",
            sub: "one beautiful habit in the making",
            color: "yellow",
          },
        ].map((s) => (
          <section className={`stat-card ${s.color}`} key={s.label}>
            <span className="stat-icon">
              <s.icon size={21} />
            </span>
            <strong>{s.value}</strong>
            <h3>{s.label}</h3>
            <p>{s.sub}</p>
          </section>
        ))}
      </div>
      <div className="progress-layout">
        <section className="activity-chart panel">
          <div className="section-heading">
            <div>
              <h2>A little time, well spent.</h2>
              <p>Your focus time over the last 7 days.</p>
            </div>
            <span className="chart-legend">
              <i />
              Minutes of focus
            </span>
          </div>
          <div className="bar-chart">
            <div className="chart-grid">
              <span>{max} min</span>
              <span>{Math.round(max / 2)}</span>
              <span>0</span>
            </div>
            <div className="chart-bars">
              {days.map((d, i) => (
                <div className="chart-column" key={d.key}>
                  <div className="bar-area">
                    <span
                      className={i === 6 ? "today" : ""}
                      style={{
                        height: `${Math.max(2, (d.minutes / max) * 100)}%`,
                      }}
                      title={`${d.label}: ${d.minutes} minutes`}
                    >
                      {d.minutes > 0 && <small>{d.minutes}</small>}
                    </span>
                  </div>
                  <span>{i === 6 ? "Today" : d.label}</span>
                </div>
              ))}
            </div>
          </div>
          {!progress.seconds && (
            <p className="chart-empty-note">
              <Sparkles size={14} /> Your first focus session is where this
              story begins.
            </p>
          )}
        </section>
        <section className="subject-progress panel">
          <h2>Growing, a topic at a time.</h2>
          <p>Every chapter is a new possibility.</p>
          {[...new Set(topics.map((t) => t.subject))].map((s, i) => {
            const group = topics.filter((t) => t.subject === s);
            const count = group.filter((t) =>
              progress.completed.includes(t.id),
            ).length;
            return (
              <div className={`subject-progress-row ${group[0].color}`} key={s}>
                <div>
                  <span>
                    <SubjectIcon size={16} type={group[0].icon} />
                    {s}
                  </span>
                  <strong>
                    {count}
                    <span> / {group.length}</span>
                  </strong>
                </div>
                <div className="progress-track">
                  <span style={{ width: `${(count / group.length) * 100}%` }} />
                </div>
              </div>
            );
          })}
          <button className="button button-purple full-width" onClick={onStart}>
            Keep the curiosity going <ArrowUpRight size={16} />
          </button>
        </section>
      </div>
      <section className="recent-activity panel">
        <div className="section-heading">
          <div>
            <h2>Your little wins.</h2>
            <p>The moments that add up to something good.</p>
          </div>
          <Trophy size={23} />
        </div>
        {progress.activity.length ? (
          [...progress.activity]
            .reverse()
            .slice(0, 8)
            .map((a, i) => (
              <div className="activity-row" key={i}>
                <span className="activity-icon">
                  {a.type === "focus" ? (
                    <Clock3 size={17} />
                  ) : (
                    <CheckCircle2 size={17} />
                  )}
                </span>
                <div>
                  <strong>{a.title}</strong>
                  <span>
                    {a.type === "focus"
                      ? "Made a little time for focus"
                      : "Explored a new topic"}
                  </span>
                </div>
                <time>
                  {new Date(a.date).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                  })}
                </time>
              </div>
            ))
        ) : (
          <div className="activity-empty">
            <SproutArt />
            <div>
              <h3>Good things take little beginnings.</h3>
              <p>
                Explore a lesson or finish a focus session. Your wins will find
                a home here.
              </p>
            </div>
            <button className="text-button" onClick={onStart}>
              Find my first aha <ArrowRight size={15} />
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function SettingsDialog({
  onModels,
  onInstall,
  name,
  setName,
  speech,
  aiAvailable,
  onClose,
  onReset,
  notify,
}) {
  const [draft, setDraft] = useState(name);
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <Dialog
      title="A little more you."
      subtitle="Make your learning space feel just right."
      onClose={onClose}
      className="settings-modal"
    >
      <label className="field-label" htmlFor="name">
        What should S-Bud call you?
      </label>
      <input
        className="form-input"
        id="name"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={24}
        placeholder="Your first name"
      />
      <label className="field-label" htmlFor="voice">
        S-Bud’s voice
      </label>
      <select
        className="form-input"
        id="voice"
        value={speech.voiceName}
        onChange={(e) => speech.setVoiceName(e.target.value)}
        disabled={!speech.supported}
      >
        <option value="">Your browser’s friendly default</option>
        {speech.voices.map((v) => (
          <option key={v.name} value={v.name}>
            {v.name} ({v.lang})
          </option>
        ))}
      </select>
      <button
        className="text-button voice-preview"
        disabled={!speech.supported}
        onClick={() =>
          speech.speak(
            "Hey, study buddy! A little curiosity, a little practice, and a whole lot of possibility. We’ve got this.",
          )
        }
      >
        <Volume2 size={15} />
        Hear a little hello
      </button>
      <div className={`connection-status ${aiAvailable ? "connected" : ""}`}>
        <span className="connection-icon">
          <Sparkles size={19} />
        </span>
        <div>
          <strong>
            {aiAvailable
              ? "Your AI tutor is connected"
              : "Local mode. Still a good little buddy."}
          </strong>
          <p>
            {aiAvailable
              ? "AI questions share relevant syllabus text with your selected provider. Browser speech may use your device’s speech service."
              : "Connect OpenAI, Claude, or Gemini from AI settings. Local lessons, excerpts, flashcards, and voice still work without a key."}
          </p>
        </div>
      </div>
      <div className="settings-shortcuts">
        <button className="button button-white" onClick={onModels}>
          <Cpu size={15} />
          AI models & connections
          <ArrowUpRight size={13} />
        </button>
        <button className="button button-white" onClick={onInstall}>
          <Download size={15} />
          Install S-Bud
          <ArrowUpRight size={13} />
        </button>
      </div>
      <div className="settings-privacy">
        <ShieldCheck size={17} />
        <p>
          Your syllabus and progress live in this browser. Microphone
          recognition and some voices may use your browser’s speech provider.
        </p>
      </div>
      <button
        className="button button-purple full-width"
        disabled={!draft.trim()}
        onClick={() => {
          setName(draft.trim());
          notify("A little more you. Preferences saved.");
          onClose();
        }}
      >
        Save my preferences <Check size={16} />
      </button>
      <div className="reset-workspace">
        {confirmReset ? (
          <>
            <p>
              This removes your uploaded syllabus and learning progress from
              this browser. Ready for a fresh start?
            </p>
            <div>
              <button
                className="text-button"
                onClick={() => setConfirmReset(false)}
              >
                Keep my little universe
              </button>
              <button className="danger-button" onClick={onReset}>
                Yes, reset workspace
              </button>
            </div>
          </>
        ) : (
          <button onClick={() => setConfirmReset(true)}>
            Start fresh · reset workspace
          </button>
        )}
      </div>
    </Dialog>
  );
}

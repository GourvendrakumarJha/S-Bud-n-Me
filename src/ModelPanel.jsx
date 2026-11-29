import React, { useState } from "react";
import {
  ArrowUpRight,
  Check,
  ShieldCheck,
  Sparkles,
  KeyRound,
  LoaderCircle,
  Eye,
  EyeOff,
  Unplug,
  LockKeyhole,
} from "lucide-react";
import { MODEL_CATALOG } from "./ai-models.js";

export default function ModelPanel({
  status,
  selectedModel,
  onModel,
  onStatus,
  onClose,
  notify,
}) {
  const embedded = window.self !== window.top;
  const safeToConnect = !embedded && window.isSecureContext;
  const [provider, setProvider] = useState("openai");
  const [key, setKey] = useState("");
  const [authType, setAuthType] = useState("api-key");
  const usingToken = provider === "custom" && authType === "bearer-token";
  const credentialName = usingToken ? "access token" : "API key";
  const [format, setFormat] = useState("openai");
  const [baseUrl, setBaseUrl] = useState("");
  const [customModel, setCustomModel] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changeProvider = (nextProvider) => {
    if (nextProvider !== provider) {
      setKey("");
      setShow(false);
    }
    setProvider(nextProvider);
    setError("");
  };
  const models = status.models?.length
    ? status.models
    : MODEL_CATALOG.map((m) => ({
        ...m,
        available: status.aiAvailable && m.provider === "openai",
      }));
  const connect = async () => {
    if (!safeToConnect) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-sbud-client": "web" },
        body: JSON.stringify({ provider, ...(usingToken ? { authType: "bearer-token", accessToken: key } : { apiKey: key }), ...(provider === "custom" ? { baseUrl, model: customModel, format } : {}) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Connection failed.");
      onStatus(data);
      onModel(MODEL_CATALOG.find((m) => m.provider === provider).id);
      setKey("");
      notify("AI connected for this browser session. Your tutor is ready.");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const disconnect = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/connections", {
        method: "DELETE",
        headers: { "x-sbud-client": "web" },
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      onStatus(data);
      onModel("local");
      notify(
        "Session keys removed. Server-configured models, if any, remain available.",
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="model-panel">
      <div className="model-panel-intro">
        <span className="studio-kicker">
          <Sparkles size={13} /> A GREAT MIND BEHIND EVERY PERSONALITY
        </span>
        <h2>
          Pick the brain.
          <br />
          <span>Keep the personality.</span>
        </h2>
        <p>
          Your tutor’s character stays the same. Choose the model that powers
          its thinking.
        </p>
      </div>
      <div className="model-list">
        <button
          className={`model-option ${selectedModel === "local" ? "selected" : ""}`}
          onClick={() => onModel("local")}
        >
          <span className="model-mark local-mark">✳</span>
          <span>
            <strong>
              Local study mode<small>NO KEY NEEDED</small>
            </strong>
            <span>
              Starter lessons & uploaded source excerpts. Not a generative AI.
            </span>
          </span>
          {selectedModel === "local" ? (
            <Check size={16} />
          ) : (
            <span className="model-radio" />
          )}
        </button>
        {models.map((m) => (
          <button
            key={m.id}
            className={`model-option ${selectedModel === m.id ? "selected" : ""}`}
            onClick={() => {
              if (m.available) onModel(m.id);
              else changeProvider(m.provider);
            }}
          >
            <span className="model-mark" style={{ color: m.color }}>
              {m.mark}
            </span>
            <span>
              <strong>
                {m.name}
                <small className={m.available ? "configured" : ""}>
                  {m.available ? "READY" : "CONNECT KEY"}
                </small>
              </strong>
              <span>
                {m.company} · {m.note}
              </span>
            </span>
            {selectedModel === m.id ? (
              <Check size={16} />
            ) : m.available ? (
              <span className="model-radio" />
            ) : (
              <LockKeyhole size={14} />
            )}
          </button>
        ))}
      </div>
      <div className="connect-ai-box">
        <div>
          <KeyRound size={16} />
          <h3>Bring your AI key. Meet your tutor.</h3>
        </div>
        <p>
          Connect a provider for this browser session. A small test request
          verifies your key. Provider usage charges may apply.
        </p>
        {!safeToConnect && (
          <div className="ai-tab-notice">
            <ShieldCheck size={15} />
            <p>
              {embedded
                ? "Session keys need a full browser tab so privacy-protected cookies work reliably."
                : "For your security, connecting a key requires HTTPS or localhost."}
              {embedded && (
                <a href="/#ai" target="_blank" rel="noopener noreferrer">
                  Open AI settings in a full tab <ArrowUpRight size={12} />
                </a>
              )}
            </p>
          </div>
        )}
        <label htmlFor="ai-provider">AI provider</label>
        <select
          id="ai-provider"
          value={provider}
          disabled={busy || !safeToConnect}
          onChange={(e) => changeProvider(e.target.value)}
        >
          <option value="openai">OpenAI</option>
          <option value="anthropic">Anthropic</option>
          <option value="google">Google Gemini</option>
          <option value="nvidia">NVIDIA</option>
          <option value="custom">Custom API</option>
        </select>
        {provider === "nvidia" && <p>NVIDIA API Catalog · Llama 3.3 70B. Paste your NVIDIA API key.
          Requests use NVIDIA’s hosted endpoint; your NVIDIA account’s quota and model access apply.</p>}
        {provider === "custom" && (
          <>
            <label htmlFor="ai-format">API format</label>
            <select id="ai-format" value={format} disabled={busy || !safeToConnect}
              onChange={(e) => { setFormat(e.target.value); setKey(""); setShow(false); setError(""); }}>
              <option value="openai">Chat Completions</option>
              <option value="anthropic">Anthropic Messages</option>
              <option value="gemini">Gemini GenerateContent</option>
            </select>
            <label htmlFor="ai-base-url">API base URL</label>
            <input id="ai-base-url" type="url" value={baseUrl}
              onChange={(e) => { setBaseUrl(e.target.value); setKey(""); setShow(false); }}
              placeholder="https://api.your-provider.com/v1" maxLength={300}
              autoComplete="off" spellCheck={false} disabled={busy || !safeToConnect} />
            <label htmlFor="ai-custom-model">Model ID</label>
            <input id="ai-custom-model" value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder="Exact model ID from your provider" maxLength={160}
              autoComplete="off" spellCheck={false} disabled={busy || !safeToConnect} />
            <p>Choose the request/response format used by your provider—not necessarily OpenAI.
              {format === "openai" ? " Chat Completions appends /chat/completions and uses Bearer authentication."
                : format === "anthropic" ? " Messages appends /messages and sends API keys in x-api-key."
                  : " GenerateContent appends /models/{model}:generateContent and sends API keys in x-goog-api-key."}
              {" "}Access tokens use Authorization: Bearer for all formats. Enter the API base URL,
              usually ending in /v1 (Chat Completions or Messages) or /v1beta (Gemini).
              Only public HTTPS endpoints on port 443 are allowed—not localhost.
              Your key and selected study excerpts go to this provider. Only use an endpoint you trust.
              Changing the URL clears the credential; paste it last.</p>
            <label htmlFor="ai-auth-type">Authentication type</label>
            <select id="ai-auth-type" value={authType} disabled={busy || !safeToConnect}
              onChange={(e) => { setAuthType(e.target.value); setKey(""); setShow(false); setError(""); }}>
              <option value="api-key">API key</option>
              <option value="bearer-token">Access / Bearer token</option>
            </select>
            {usingToken && <p>Paste a raw access token or Bearer followed by the token.
              Use a token issued for this provider’s API—not a browser session cookie.
              Tokens are not refreshed automatically; reconnect when yours expires.</p>}
          </>
        )}
        <label htmlFor="ai-key">{usingToken ? "Access token" : "API key"} · never stored in plaintext on your device</label>
        <div className="secret-input">
          <input
            id="ai-key"
            type={show ? "text" : "password"}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={usingToken ? "Paste access token or Bearer token" : "Paste your provider API key"}
            autoComplete="off"
            spellCheck={false}
            maxLength={provider === "custom" ? 2016 : 500}
            disabled={busy || !safeToConnect}
          />
          <button
            onClick={() => setShow(!show)}
            aria-label={`${show ? "Hide" : "Show"} ${credentialName}`}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="button button-purple full-width"
          disabled={busy || !safeToConnect || key.trim().length < (provider === "custom" ? 1 : 16) || (provider === "custom" && (!baseUrl.trim() || !customModel.trim()))}
          onClick={connect}
        >
          {busy ? (
            <LoaderCircle size={16} className="spin" />
          ) : (
            <Sparkles size={16} />
          )}{" "}
          {busy ? "Checking connection…" : "Connect securely"}
          <ArrowUpRight size={15} />
        </button>
        <p className="model-privacy">
          <ShieldCheck size={14} />
          Credentials expire from the app after 4 hours (or become unusable sooner if the provider expires them) and are protected in server memory or an
          encrypted HttpOnly session cookie, depending on the host. Disconnect
          removes this browser’s cookie. Chat context is shared with your chosen
          AI provider only when you ask a question.
        </p>
        {models.some((m) => m.sessionKey) && (
          <button
            className="disconnect-ai"
            disabled={busy || !safeToConnect}
            onClick={disconnect}
          >
            <Unplug size={14} />
            Disconnect session keys
          </button>
        )}
      </div>
      <div className="model-server-note">
        <strong>Prefer server-managed keys?</strong>
        <p>
          Set OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_API_KEY, or NVIDIA_API_KEY in the
          server’s environment and restart. Keys are never bundled with the app.
          Your host must allow connections to the selected provider.
        </p>
      </div>
      <button className="button button-dark full-width" onClick={onClose}>
        Back to my study space <Check size={15} />
      </button>
    </div>
  );
}

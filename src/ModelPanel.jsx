import React, { useState, useEffect } from "react";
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
import {
  MODEL_CATALOG,
  PROVIDERS,
  FREE_ACCESS_LABELS,
  openRouterModel,
  nativeModel,
  providerModel,
  getModel,
} from "./ai-models.js";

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
  const [freeModels, setFreeModels] = useState([]);
  const [catalogMessage, setCatalogMessage] = useState(
    "Load the live OpenRouter list for more free models.",
  );
  const [catalogBusy, setCatalogBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [accessFilter, setAccessFilter] = useState("all");
  const initial =
    selectedModel !== "local" ? getModel(selectedModel) : MODEL_CATALOG[0];
  const [connectionModelId, setConnectionModelId] = useState(initial.id);
  const [accountId, setAccountId] = useState("");
  const [provider, setProvider] = useState(initial.provider);
  const [accountModels, setAccountModels] = useState([]);
  const [accountMessage, setAccountMessage] = useState("");
  const [exactId, setExactId] = useState("");
  const [testDetails, setTestDetails] = useState(null);
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(status.remembered === true);
  const [diagnostic, setDiagnostic] = useState("");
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
    setExactId("");
    setAccountMessage("");
    setDiagnostic("");
    setTestDetails(null);
    setConnectionModelId(
      MODEL_CATALOG.find((m) => m.provider === nextProvider)?.id,
    );
    setError("");
  };
  const baseModels = status.models?.length
    ? status.models
    : MODEL_CATALOG.map((m) => ({
        ...m,
        available: status.aiAvailable && m.provider === "openai",
      }));
  const router = baseModels.find((m) => m.provider === "openrouter");
  const dynamicSelected = openRouterModel(selectedModel);
  const discovered = [...freeModels, ...accountModels];
  [nativeModel(selectedModel), nativeModel(connectionModelId)]
    .filter(Boolean)
    .forEach((m) => {
      if (!discovered.some((d) => d.id === m.id)) discovered.unshift(m);
    });
  if (dynamicSelected && !discovered.some((m) => m.id === selectedModel))
    discovered.unshift(dynamicSelected);
  const models = [
    ...baseModels,
    ...discovered
      .filter((m) => !baseModels.some((base) => base.id === m.id))
      .map((m) => ({
        ...m,
        available: Boolean(
          baseModels.find((base) => base.provider === m.provider)?.available,
        ),
        sessionKey: Boolean(
          baseModels.find((base) => base.provider === m.provider)?.sessionKey,
        ),
        verifiedAt:
          status.verified?.[m.provider]?.model === m.model
            ? status.verified[m.provider].at
            : null,
      })),
  ];
  const providerInfo = PROVIDERS.find((p) => p.id === provider);
  const visibleModels = models.filter((m) => {
    const kind = PROVIDERS.find((p) => p.id === m.provider)?.kind;
    return (
      `${m.name} ${m.company} ${m.model}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (accessFilter === "all" ||
        (accessFilter === "ready" && m.available) ||
        (accessFilter === "free" &&
          ["free-tier", "free-models"].includes(kind)) ||
        (accessFilter === "trial" &&
          ["evaluation", "trial", "credits"].includes(kind)))
    );
  });
  const loadFreeModels = async (signal) => {
    setCatalogBusy(true);
    try {
      const response = await fetch("/api/free-models", {
        signal: signal || AbortSignal.timeout(12000),
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.models))
        throw new Error("Unavailable");
      // Reconstruct only valid free IDs; never accept an endpoint from discovery.
      const valid = data.models
        .map((m) => openRouterModel(m.id, m.name))
        .filter(Boolean);
      setFreeModels(valid);
      setCatalogMessage(
        data.stale
          ? data.warning ||
              "Showing a cached free-model list; availability may have changed."
          : `${valid.length} free OpenRouter variants discovered. One OpenRouter key unlocks these choices; quotas still apply.`,
      );
    } catch (error) {
      if (signal?.aborted) return;
      setCatalogMessage(
        "Live discovery unavailable. The free auto router still works with your key. Retry later; no paid models are substituted.",
      );
    } finally {
      if (!signal?.aborted) setCatalogBusy(false);
    }
  };
  useEffect(() => {
    const controller = new AbortController();
    loadFreeModels(controller.signal);
    return () => controller.abort();
  }, []);
  const connect = async () => {
    if (!safeToConnect) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-sbud-client": "web" },
        body: JSON.stringify({
          provider,
          ...(remember || status.remembered ? { remember } : {}),
          ...(provider !== "custom" ? { modelId: connectionModelId } : {}),
          ...(provider === "cloudflare" ? { accountId } : {}),
          ...(usingToken
            ? { authType: "bearer-token", accessToken: key }
            : { apiKey: key }),
          ...(provider === "custom"
            ? { baseUrl, model: customModel, format }
            : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Connection failed.");
      onStatus(data);
      onModel(connectionModelId);
      setKey("");
      notify(
        remember
          ? "AI connected. Remembered on this device for up to 30 days."
          : "AI connected for 4 hours. Enable Remember when connecting to keep it longer.",
      );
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
      <section className="free-ai-guide" aria-label="Free AI access">
        <strong>More brains. Start with free access.</strong>
        <p>
          OpenRouter free models, Groq, Gemini, and Cloudflare offer
          quota-limited options for eligible accounts. Trial/evaluation
          providers are labeled separately. No provider keys are bundled and no
          accounts are created for you.
        </p>
        <p>{catalogMessage}</p>
        <button
          className="button button-purple"
          onClick={() => {
            changeProvider("openrouter");
            setAccessFilter("free");
            document
              .getElementById("ai-provider")
              ?.scrollIntoView({ block: "center", behavior: "smooth" });
          }}
        >
          Set up free auto router
        </button>{" "}
        <button
          className="button button-white"
          disabled={catalogBusy}
          onClick={() => loadFreeModels()}
        >
          {catalogBusy ? "Discovering free models…" : "Refresh free model list"}
        </button>
        <p>
          Check your provider's current plan, remaining quota, and data policy.
          Paid-tier keys can incur charges. We do not rotate accounts to bypass
          limits or silently switch to a paid provider.
        </p>
      </section>
      {status.sessionExpires && (
        <p className="account-notice">
          {status.remembered
            ? "Remembered on this device"
            : "Temporary connection"}{" "}
          · expires {new Date(status.sessionExpires).toLocaleString()}. Closing
          the app does not disconnect it. Signing out, clearing cookies,
          revoking the provider credential, or expiry does.
        </p>
      )}
      <div className="model-filters">
        <label>
          Find a model
          <input
            aria-label="Search AI models"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Model or provider name"
          />
        </label>
        <label>
          Access type
          <select
            aria-label="Filter AI access"
            value={accessFilter}
            onChange={(e) => setAccessFilter(e.target.value)}
          >
            <option value="all">All models</option>
            <option value="free">Free models & free tiers</option>
            <option value="trial">Trial, credits & evaluation</option>
            <option value="ready">Connected models</option>
          </select>
        </label>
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
        {visibleModels.map((m) => (
          <button
            key={m.id}
            className={`model-option ${selectedModel === m.id ? "selected" : ""}`}
            onClick={() => {
              if (m.available) {
                onModel(m.id);
                setDiagnostic("");
                setTestDetails(null);
              } else {
                changeProvider(m.provider);
                setConnectionModelId(m.id);
              }
            }}
          >
            <span className="model-mark" style={{ color: m.color }}>
              {m.mark}
            </span>
            <span>
              <strong>
                {m.name}
                <small
                  className={m.available ? "configured" : ""}
                  title={
                    m.verifiedAt
                      ? `Last successful inference: ${new Date(m.verifiedAt).toLocaleString()}. Access may change.`
                      : "A saved key is not a successful model test."
                  }
                >
                  {m.verifiedAt
                    ? "VERIFIED"
                    : m.available
                      ? "KEY CONNECTED · UNTESTED"
                      : "CONNECT KEY"}
                </small>
              </strong>
              <span>
                {m.company} · {m.note}
                <em className="model-access-label">
                  {
                    FREE_ACCESS_LABELS[
                      PROVIDERS.find((p) => p.id === m.provider)?.kind
                    ]
                  }
                </em>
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
          {PROVIDERS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {providerInfo && (
          <div className="provider-access-info">
            <strong>{FREE_ACCESS_LABELS[providerInfo.kind]}</strong>
            <p>{providerInfo.note}</p>
            {providerInfo.signup && (
              <a
                href={providerInfo.signup}
                target="_blank"
                rel="noopener noreferrer"
              >
                Get a {providerInfo.name} key ↗
              </a>
            )}
            {providerInfo.docs && (
              <a
                href={providerInfo.docs}
                target="_blank"
                rel="noopener noreferrer"
              >
                Check pricing and limits ↗
              </a>
            )}
          </div>
        )}
        {provider !== "custom" && (
          <>
            <label htmlFor="ai-connection-model">
              Model to verify and select
            </label>
            <select
              id="ai-connection-model"
              value={connectionModelId}
              disabled={busy || !safeToConnect}
              onChange={(e) => {
                setConnectionModelId(e.target.value);
                setDiagnostic("");
                setTestDetails(null);
                if (
                  baseModels.some((m) => m.provider === provider && m.available)
                )
                  onModel(e.target.value);
              }}
            >
              {models
                .filter((m) => m.provider === provider)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
            <p>
              Verification checks this model only. Other models on the same
              provider use the same key but may have different quotas or
              permissions.
            </p>
          </>
        )}
        {!["custom", "openrouter"].includes(provider) && (
          <section
            className="account-model-discovery"
            aria-label="Account model discovery"
          >
            <strong>Use models from your own account</strong>
            <p>
              Presets can become outdated. Load the provider's current model
              list using the key entered below, or the existing connection.
              Listing a model does not prove inference access.
            </p>
            <button
              className="button button-white"
              disabled={
                busy ||
                !safeToConnect ||
                ![
                  "openai",
                  "anthropic",
                  "google",
                  "groq",
                  "nvidia",
                  "cerebras",
                ].includes(provider)
              }
              onClick={async () => {
                setBusy(true);
                setAccountMessage("");
                setError("");
                try {
                  const response = await fetch("/api/models/discover", {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                      "x-sbud-client": "web",
                    },
                    body: JSON.stringify({
                      provider,
                      ...(key.trim() ? { apiKey: key } : {}),
                    }),
                  });
                  const data = await response.json();
                  if (!response.ok)
                    throw new Error(data.error || "Discovery failed.");
                  const valid = data.models
                    .map((m) => providerModel(provider, m.model, m.name))
                    .filter(Boolean);
                  setAccountModels((prev) => [
                    ...prev.filter((m) => m.provider !== provider),
                    ...valid,
                  ]);
                  setAccountMessage(
                    `${valid.length} account models loaded. ${data.warning || "Test an exact model to verify access."}`,
                  );
                  if (valid.length) setConnectionModelId(valid[0].id);
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Load my provider models
            </button>
            <label htmlFor="native-model-id">Exact native model ID</label>
            <input
              id="native-model-id"
              value={exactId}
              maxLength={160}
              placeholder="Model ID from your provider dashboard"
              onChange={(e) => setExactId(e.target.value)}
              disabled={busy}
            />
            <button
              className="button button-white"
              disabled={busy || !exactId.trim()}
              onClick={() => {
                const m = providerModel(provider, exactId.trim());
                if (!m)
                  return setError(
                    "Enter a valid model ID, not a URL or API key.",
                  );
                setAccountModels((prev) => [
                  ...prev.filter((d) => d.id !== m.id),
                  m,
                ]);
                setConnectionModelId(m.id);
                setExactId("");
                if (
                  baseModels.some(
                    (base) => base.provider === provider && base.available,
                  )
                )
                  onModel(m.id);
              }}
            >
              Use exact model ID
            </button>
            {accountMessage && <p role="status">{accountMessage}</p>}
            <p>
              Never paste an API key in the model ID. Provider plan pricing
              applies; only OpenRouter's separate free-only catalog enforces
              zero-price routing.
            </p>
          </section>
        )}
        {provider === "cloudflare" && (
          <>
            <label htmlFor="ai-account-id">Cloudflare account ID</label>
            <input
              id="ai-account-id"
              value={accountId}
              maxLength={32}
              autoComplete="off"
              spellCheck={false}
              placeholder="32 hexadecimal characters"
              disabled={busy || !safeToConnect}
              onChange={(e) => {
                setAccountId(e.target.value.trim());
                setKey("");
                setShow(false);
              }}
            />
            <p>
              Use a scoped Workers AI API token, not your Global API Key.
              Changing the account clears the token; paste it last.
            </p>
          </>
        )}
        {provider === "custom" && (
          <>
            <label htmlFor="ai-format">API format</label>
            <select
              id="ai-format"
              value={format}
              disabled={busy || !safeToConnect}
              onChange={(e) => {
                setFormat(e.target.value);
                setKey("");
                setShow(false);
                setError("");
              }}
            >
              <option value="openai">Chat Completions</option>
              <option value="anthropic">Anthropic Messages</option>
              <option value="gemini">Gemini GenerateContent</option>
            </select>
            <label htmlFor="ai-base-url">API base URL</label>
            <input
              id="ai-base-url"
              type="url"
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value);
                setKey("");
                setShow(false);
              }}
              placeholder="https://api.your-provider.com/v1"
              maxLength={300}
              autoComplete="off"
              spellCheck={false}
              disabled={busy || !safeToConnect}
            />
            <label htmlFor="ai-custom-model">Model ID</label>
            <input
              id="ai-custom-model"
              value={customModel}
              onChange={(e) => setCustomModel(e.target.value)}
              placeholder="Exact model ID from your provider"
              maxLength={160}
              autoComplete="off"
              spellCheck={false}
              disabled={busy || !safeToConnect}
            />
            <p>
              Choose the request/response format used by your provider—not
              necessarily OpenAI.
              {format === "openai"
                ? " Chat Completions appends /chat/completions and uses Bearer authentication."
                : format === "anthropic"
                  ? " Messages appends /messages and sends API keys in x-api-key."
                  : " GenerateContent appends /models/{model}:generateContent and sends API keys in x-goog-api-key."}{" "}
              Access tokens use Authorization: Bearer for all formats. Enter the
              API base URL, usually ending in /v1 (Chat Completions or Messages)
              or /v1beta (Gemini). Only public HTTPS endpoints on port 443 are
              allowed—not localhost. Your key and selected study excerpts go to
              this provider. Only use an endpoint you trust. Changing the URL
              clears the credential; paste it last.
            </p>
            <label htmlFor="ai-auth-type">Authentication type</label>
            <select
              id="ai-auth-type"
              value={authType}
              disabled={busy || !safeToConnect}
              onChange={(e) => {
                setAuthType(e.target.value);
                setKey("");
                setShow(false);
                setError("");
              }}
            >
              <option value="api-key">API key</option>
              <option value="bearer-token">Access / Bearer token</option>
            </select>
            {usingToken && (
              <p>
                Paste a raw access token or Bearer followed by the token. Use a
                token issued for this provider’s API—not a browser session
                cookie. Tokens are not refreshed automatically; reconnect when
                yours expires.
              </p>
            )}
          </>
        )}
        <label className="remember-connection">
          <input
            type="checkbox"
            checked={remember}
            disabled={
              busy || !safeToConnect || status.sessionStorage === "memory"
            }
            onChange={(e) => setRemember(e.target.checked)}
          />{" "}
          Remember AI connections on this trusted device for up to 30 days.
          Credentials remain encrypted in an HttpOnly cookie. Do not enable on
          shared devices.
        </label>
        <label htmlFor="ai-key">
          {usingToken ? "Access token" : "API key"} · never stored in plaintext
          on your device
        </label>
        <div className="secret-input">
          <input
            id="ai-key"
            type={show ? "text" : "password"}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={
              usingToken
                ? "Paste access token or Bearer token"
                : "Paste your provider API key"
            }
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
          disabled={
            busy ||
            !safeToConnect ||
            key.trim().length < (provider === "custom" ? 1 : 16) ||
            (provider === "custom" &&
              (!baseUrl.trim() || !customModel.trim())) ||
            (provider === "cloudflare" && !/^[a-fA-F0-9]{32}$/.test(accountId))
          }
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
          Temporary connections expire after 4 hours; remembered connections
          after 30 days (or sooner if the provider revokes or expires the
          credential) and are protected in server memory or an encrypted
          HttpOnly session cookie, depending on the host. Disconnect removes
          this browser’s cookie. Chat context is shared with your chosen AI
          provider only when you ask a question.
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
      {models.some((m) => m.id === selectedModel && m.available) && (
        <div className="model-server-note">
          <strong>Check the selected model</strong>
          <p>
            A connected key does not guarantee access to every model. This sends
            a small real request to the selected provider; quota or usage
            charges may apply.
          </p>
          <button
            className="button button-white"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setDiagnostic("");
              setTestDetails(null);
              try {
                const response = await fetch("/api/models/test", {
                  method: "POST",
                  credentials: "same-origin",
                  headers: {
                    "Content-Type": "application/json",
                    "x-sbud-client": "web",
                  },
                  body: JSON.stringify({ modelId: selectedModel }),
                });
                const result = await response.json();
                if (!response.ok)
                  throw new Error(result.error || "Connection test failed.");
                onStatus(result);
                setTestDetails(result);
                setDiagnostic(
                  "This model answered successfully. Your connection is working.",
                );
              } catch (e) {
                setDiagnostic(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            Test selected model
          </button>
          {diagnostic && <p role="status">{diagnostic}</p>}
          {testDetails && (
            <div className="model-test-details">
              <strong>Actual provider reply</strong>
              <blockquote>{testDetails.reply}</blockquote>
              <small>
                {testDetails.latencyMs} ms ·{" "}
                {testDetails.usage?.inputTokens ?? "—"} input tokens ·{" "}
                {testDetails.usage?.outputTokens ?? "—"} output tokens. This is
                reported usage, not an invoice.
              </small>
            </div>
          )}
        </div>
      )}
      {baseModels.some((m) => m.sessionKey) && (
        <section
          className="model-server-note"
          aria-label="Manage provider connections"
        >
          <strong>Manage provider connections</strong>
          <p>
            Remove one provider without disconnecting the others. Server-managed
            keys cannot be removed here.
          </p>
          {PROVIDERS.filter((p) =>
            baseModels.some((m) => m.provider === p.id && m.sessionKey),
          ).map((p) => (
            <button
              key={p.id}
              className="button button-white"
              disabled={busy || !safeToConnect}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  const response = await fetch(
                    `/api/connections?provider=${p.id}`,
                    { method: "DELETE", headers: { "x-sbud-client": "web" } },
                  );
                  const result = await response.json();
                  if (!response.ok) throw new Error(result.error);
                  onStatus(result);
                  if (getModel(selectedModel).provider === p.id)
                    onModel("local");
                  notify(`${p.name} session credential removed.`);
                } catch (e) {
                  setError(e.message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Disconnect {p.name}
            </button>
          ))}
        </section>
      )}
      <div className="model-server-note">
        <strong>Prefer server-managed keys?</strong>
        <p>
          Set provider keys in the server environment (see .env.example), then
          restart. Cloudflare also needs CLOUDFLARE_ACCOUNT_ID. Keys are never
          bundled with the app. Your host must allow connections to the selected
          provider.
        </p>
      </div>
      <button className="button button-dark full-width" onClick={onClose}>
        Back to my study space <Check size={15} />
      </button>
    </div>
  );
}

# S-Bud · Your Study Crew

Four personalities. Your syllabus. A study companion that makes it click.

A responsive, installable study app with original character artwork, real-time **Three.js 3D tutors**, browser speech, syllabus uploads, and server-side integrations for **OpenAI, Anthropic Claude, Google Gemini, NVIDIA, OpenRouter, Groq, Cloudflare Workers AI, Cohere, Cerebras, and custom providers in multiple API formats**.

## Run it

Requires **Node.js 22+**.

```sh
npm install
npm run dev
```

Open `http://localhost:3000`. The server binds to `0.0.0.0`; browser API requests are same-origin. For the installable, offline-enabled production app:

```sh
npm run build
npm start
```

Deploy this Node/Express server behind **HTTPS**. Express serves the built frontend, manifest, service worker, and API. `PORT` defaults to `3000`. A static-only upload does not include the AI backend.

## Guest login, saved progress, and backups

The welcome page offers a **device-local guest ID**, either with a password (8–128 characters) or without one. A quick-guest option creates an ID automatically. **My account** shows the ID, save status, backup controls, and sign out. Existing browser study data can be moved into the first guest profile.

- Password guests encrypt their study workspace at rest with **AES-256-GCM**, a random salt, and a PBKDF2-SHA-256 key derived using 210,000 iterations. The password and derived key are not stored. Reopening requires unlocking. This is local data protection, **not server authentication**, and cannot protect an unlocked page against malicious scripts or a compromised device.
- Passwordless guests reopen automatically and can be opened by anyone using that browser. Each guest ID has its own workspace. IDs are local, not globally reserved; there is no account recovery or password reset.
- Progress autosaves. **My progress → Save progress now** saves explicitly; **Export progress backup** downloads a portable JSON snapshot. Restore from **My account**, or import on the welcome page. Enter the backup password in the password field before importing a protected backup. Protected backups stay encrypted; unprotected backups contain readable study data. Backups include study documents/preferences/progress, including retained chat history, **never stored provider credentials**.
- Export before changing devices or clearing site data. There is **no cloud sync**. Browser storage quotas/private browsing can prevent persistence; save failures are shown. Keep a separate backup and your password. Signing out saves first and disconnects this browser's AI keys; it requires access to the API so it can clear the protected cookie.
- **Google/Gmail and phone sign-in are not configured** and are labeled unavailable on the page. They require an authentication backend and configured OAuth/SMS providers; the current Supabase connection needs reauthorization before those can be set up. No mock OAuth or SMS verification is presented as real login.

## Meet the crew

| Tutor     | Personality                       | Teaching approach                                                            |
| --------- | --------------------------------- | ---------------------------------------------------------------------------- |
| **S-Bud** | Cheerful, gentle sidekick         | Small steps → concrete example → encouragement → recall                      |
| **Blaze** | Fiery tough-love coach            | Focus challenge → no-fluff explanation → practice drill → recap              |
| **Nova**  | Theatrically self-obsessed genius | Big-picture reveal → elegant connection → worked example → learner spotlight |
| **Pixel** | Funny, playful explainer          | Useful analogy → explicitly accurate explanation → recall game               |

Selection is saved in this browser and controls the theme, portrait, 3D character, chat greeting, local explanation structure, spoken pacing/pitch, and AI system prompt. Character auditions can be played/stopped before choosing. Each tutor/model/topic/source combination keeps a separate saved conversation, without losing learning progress.

The fiery tutor targets **confusion, not the learner**. Nova brags about their own teaching, never the learner’s inferiority. Personality never overrides accuracy, uncertainty, or respect.

### Real 3D, lightweight portraits

The hero and personality lab render procedural Three.js characters with lighting, shadows, floating geometry, pointer tracking, a click/keyboard spin, and speech-driven mouth animation. The renderer is lazy-loaded, capped at 30 FPS and 1.5× pixel density, pauses offscreen/in background tabs, respects reduced-motion preferences, and disposes GPU resources on unmount. Original sculpted SVG portraits provide a fallback where WebGL is unavailable. Gallery cards use these portraits rather than opening four WebGL contexts.

## Optional teaching-content file

Use **Upload teaching content** on the dashboard, syllabus, study room, or flashcards page to supply a separate **PDF, DOCX, TXT, or Markdown** file (or paste text). Successful upload turns on **Teach only from this file** automatically. Your original syllabus is kept separately; switch file-only mode off to restore it, replace the teaching file, or remove it at any time.

- File-only lessons and flashcard answers contain extracted source passages, not starter lessons or invented definitions, examples, analogies, or quizzes. Heading-only outlines display a request for fuller notes instead of generated teaching facts.
- Local chat retrieves literal source excerpts. Connected AI selects excerpts under a strict, source-only system instruction; the backend verifies that every selected passage occurs verbatim in the provided context and discards all model-written prose. Invalid/unsupported output produces a missing-answer notice. **Strict mode is intentionally extractive, not free-form paraphrasing.**
- The verifier checks source membership, not whether a passage actually answers the question or whether the original file is correct. The whole file is used up to 40,000 characters (Groq context is further bounded to 7,000 to fit small tier limits); larger documents use ranked excerpts, so a missing-answer notice can also mean the relevant passage was not retrieved. Detailed notes give better results than topic lists. No real-provider key is bundled; automated provider tests use mocks.
- Source/mode changes isolate the chat and stop speech; returning to an identical source/tutor/model/topic can reopen its retained conversation. File content and the mode are saved in this browser and usable offline. When you ask a connected AI, the selected source text and conversation are shared with that provider; file uploads themselves are parsed in the browser. Removing teaching content does not remove your syllabus. Workspace reset removes both.
- Limits: 8 MB per file, up to 100 PDF pages and 180,000 extracted characters, subject to browser-storage capacity. Scanned PDFs need text recognition first; OCR is not included.

## Connect AI

No provider credentials are bundled. The app clearly distinguishes **local study mode** from a selected AI model.

### Option A — session key in the app

1. Open S-Bud in a **full browser tab**, over HTTPS or localhost.
2. Choose **Connect AI** → your provider.
3. Enter your provider key into the app’s password field, not a chat message.
4. Choose **Connect securely**. A small real provider request checks connectivity and model access. Provider usage charges may apply.
5. Select the verified model and start a lesson; other models on that key remain untested.

Keys are sent to the same-origin backend. Temporary connections expire after **four hours**. On an encrypted-session host, opt into **Remember AI connections on this trusted device** when connecting to retain all connected provider credentials for up to **30 days**. Closing/reopening does not itself disconnect them; expiry, clearing cookies, provider revocation/expiry, signing out, or disconnecting does. Adding a provider preserves the previous remember setting unless explicitly changed. There is no automatic provider-token refresh. Local single-node mode keeps keys in server memory with a random HttpOnly cookie; a restart clears them. On Vercel, keys are protected inside an **AES-256-GCM encrypted, authenticated HttpOnly, SameSite=Strict, Secure cookie**, using a server-only encryption secret shared by instances. Plaintext keys are never stored in localStorage, service-worker caches, chat history, files, logs, or the model prompt. The password field clears after verification. Disconnect deletes this browser’s cookie; a copied encrypted cookie remains valid until expiry (revoke the provider key if compromised). Full-tab connection avoids third-party cookie restrictions in embedded previews.

### Account model discovery and real model verification

- Presets are starting points, not a guarantee of current account access. For **OpenAI, Anthropic, Gemini, Groq, NVIDIA and Cerebras**, choose **Load my provider models**. Enter a key first or use an existing connection. Discovery calls the provider's fixed HTTPS model-list endpoint; it does **not** save the entered key. Up to 100 filtered text/chat candidates are shown. Not all providers expose account-entitlement-specific lists, so every candidate still needs an inference test.
- For native providers other than OpenRouter, **Exact native model ID** can select a model absent from the presets. The backend validates its syntax and provider and uses only that provider's fixed host; this is not a custom endpoint or arbitrary proxy. OpenRouter remains restricted to the free router and `:free` models, with zero-price routing and no paid fallback.
- **Connect securely** tests the exact selected model before storing the key. **Test selected model** re-tests an existing connection and shows a real reply, measured latency and token usage where reported. These tests consume provider quota and may incur charges. A key being present is not a verified model. Only the last successfully tested model per provider is recorded in the protected session, with a timestamp; this is historical evidence, not a guarantee against later expiry, revocation or outages.
- **Manage provider connections** removes one session credential without dropping others; Disconnect session keys still removes all. Environment-managed keys cannot be removed by the browser. The protected cookie has an overall capacity limit; connecting many long credentials may require disconnecting others.
- Native OpenAI reasoning models use completion-token limits without unsupported sampling temperature. Gemini adapters use generation-appropriate thinking options rather than sending them to every model version. No automatic cross-provider retries or paid fallbacks are performed.

### Conversations and answer controls

The study room saves the last eight source-scoped chats inside the active guest profile (encrypted at rest for password guests). Each retains up to 40 messages, subject to an 800,000-character overall history cap. Clear a conversation with confirmation, or **Export chat** as readable Markdown; exported chats contain study content and should be kept private. Progress backups now include retained chats. Clearing a teaching file does not delete all historic chats; use workspace reset to delete all retained history.

**Stop response** cancels the browser request and propagates cancellation to the provider transport when possible. Providers may still account for already-started work; cancellation does not guarantee a refund. **Retry last question** is explicit (can consume quota) and does not duplicate the question or inject an error message into the conversation. Errors are displayed outside model history. Successful answers show model/latency/reported token usage and warn when the output limit was reached.

Ordinary AI answers support Markdown lists, code, tables, links and `$...$`/`$$...$$` math. Raw HTML, unsafe links, and external image loading are not enabled; math trust features are disabled. File-only answers remain literal verified excerpts, not Markdown transformations. Conversation storage is device-local, not cloud sync.

### Custom providers — choose the API format

In **AI settings**, choose **Custom API**, then enter:

1. **API format:** select Chat Completions, Anthropic Messages, or Gemini GenerateContent. A custom provider does **not** have to use the OpenAI format.
2. **API base URL:** the provider’s HTTPS API root (usually `/v1` for Chat Completions/Messages, `/v1beta` for Gemini). Do not include the full generation endpoint; the app appends it.
3. **Model ID:** the exact identifier from that provider’s documentation, including any organization prefix or suffix.
4. **Authentication type:** choose **API key** or **Access / Bearer token**.
5. **API key or access token:** paste this last, then select **Connect securely**. Changing the endpoint or authentication type clears and re-masks the credential to avoid sending it to the wrong service.

For access tokens, paste the raw token or `Bearer <token>`; the server normalizes it to exactly one `Authorization: Bearer` header for all three formats. Use a provider-issued API access token, not a browser session cookie. Custom credentials support up to 2,000 characters (including long JWT-style tokens); the encrypted session cookie also has an overall capacity limit. If combining credentials exceeds that capacity, disconnect existing sessions and reconnect this provider alone. Tokens are never placed in localStorage, prompts, or status responses. The app does not request refresh tokens or perform OAuth sign-in/automatic refresh: if the provider expires or revokes your access token before the app’s connection expires, reconnect with a valid token.

Supported non-streaming API formats:

| Format | Appended endpoint | API-key header | Request / response shape |
| --- | --- | --- | --- |
| Chat Completions | `/chat/completions` | `Authorization: Bearer` | `messages` → `choices[0].message.content` |
| Anthropic Messages | `/messages` | `x-api-key` plus `anthropic-version: 2023-06-01` | separate `system` and `messages` → text blocks in `content` |
| Gemini GenerateContent | `/models/{model}:generateContent` | `x-goog-api-key` | `systemInstruction` and `contents` → candidate text parts |

Access-token mode uses `Authorization: Bearer` instead of either API-key header. The selected format controls both request serialization and response parsing; it is stored with the verified session and cannot be overridden by chat request bodies. Old custom sessions without a format continue to use Chat Completions. Changing format clears and re-masks the credential. Other proprietary JSON schemas, arbitrary authentication headers, OAuth flows, streaming-only APIs, and Responses-only endpoints still need a dedicated adapter. One custom endpoint/model can be connected per browser session; reconnect to replace it. Native providers can remain connected alongside it. The chosen custom model name appears in the model selector and study session.

Your API key and selected study context are sent to the endpoint you enter: **only use a provider you trust**. Custom credentials and endpoint/model configuration use the same temporary-or-remembered protected connection as native keys, never localStorage. Disconnect removes all session connections. Provider pricing, model access, daily quotas, and rate limits still apply; this feature does not grant free or unlimited tokens.

For public-host safety, only public HTTPS endpoints on port 443 are supported, without URL credentials, query parameters, or fragments. Localhost/private/link-local/reserved IPs and mixed private/public DNS results are blocked. DNS is checked at socket connection time and that address is used directly, redirects are not followed, upstream response bodies are capped at 2 MiB, and the normal request timeout applies. A Vercel deployment cannot reach an Ollama instance on your laptop through `localhost`. Custom provider secrets are session-only; the server-managed environment variables below remain for native providers.

### Option B — server-managed keys

```sh
cp .env.example .env
# Set the provider keys you need; see .env.example for all supported variables.
npm run dev
```

Server-configured providers appear as ready models. Session keys take precedence for that browser. A configured server key is not itself proof that a provider account has credits or access; provider errors are shown honestly.

### Integrated models

- **OpenAI:** GPT-4.1 mini and GPT-4o, via Chat Completions.
- **Anthropic:** Claude Sonnet 4.5, via the native Messages API.
- **Google:** Gemini 2.5 Flash plus Gemini 4 Hydrogen, Gemini 3.8 Flash, Gemini 3.6 Flash, and Gemini 3.5 Flash-Lite via `generateContent`. Eligible free-tier projects have model-specific quotas; paid projects can be billed.
- **NVIDIA:** Llama 3.3 70B (`meta/llama-3.3-70b-instruct`) at `https://integrate.api.nvidia.com/v1/chat/completions`. Select **NVIDIA** and paste an NVIDIA API Catalog key; no custom endpoint setup is needed. Optional server-managed key: `NVIDIA_API_KEY`. Availability and quota depend on the NVIDIA account.
- **OpenRouter:** `openrouter/free` plus live-discovered, zero-priced `:free` text-chat variants. One key works across its free catalog. Native OpenRouter requests never specify paid fallbacks and set zero prompt/completion/request price caps. Manual/dynamic IDs must match the strict `openrouter:organization/model:free` pattern.
- **Groq:** GPT-OSS 20B, GPT-OSS 120B, and Qwen 3.8 27B. Free-plan availability and account/model quotas apply; paid-tier accounts can be billed.
- **Cloudflare Workers AI:** 12 presets across Llama, Gemma, Qwen, DeepSeek, Mistral, Granite, and GLM. Enter your 32-hex-character account ID and a scoped Workers AI API token (Workers AI Read), **not a Global API Key**. Account changes clear the input token. The backend binds the account ID to the encrypted session and uses only Cloudflare's fixed HTTPS host. Server setup needs both `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
- **Cohere:** Command A, Command A+, and Command R7B through Cohere's compatibility endpoint. Evaluation keys have limited free usage **for evaluation, not production**; production keys are paid.
- **Cerebras:** GPT-OSS 120B and Qwen 3.8 27B. **Limited trial, not ongoing free access**; currently requires a verified payment method and credits expire after 30 days.
- **Custom:** your session-configured model and public HTTPS base URL, using the selected Chat Completions, Anthropic Messages, or Gemini GenerateContent format.

### Finding and connecting free access

Open **AI settings** → **Set up free auto router**, or filter **Free models & free tiers** and choose a model. Use **Get a provider key** to obtain your own credentials directly from that provider, then **Connect securely**. S-Bud cannot create provider accounts or grant free credits. Connecting verifies the exact selected model, not every model listed for that account. Other models using that key are selectable but may have different permissions/quotas. No keys are included in the deployment. Without a key, local study mode remains available (not generative AI).

The app includes **31 presets** (including existing paid/custom choices) plus the current OpenRouter free catalog. `/api/free-models` reads OpenRouter's public model list without sending credentials or study text, accepts only safe `:free` IDs with zero listed pricing and text-chat support, coalesces concurrent requests, caches for ten minutes per server instance, backs off after errors, and bounds upstream time/body size. Discovery failure is labeled; only the built-in free router and any explicitly stale cached entries remain, never substituted paid models. Selected dynamic IDs persist independently of catalog availability; retired models fail honestly. Browser filters distinguish free tiers, limited trials/evaluation/credits, paid APIs, and connected models.

**Free-tier availability is not a billing guarantee.** Quotas are shared by account, models can retire, and provider terms/eligibility/data-use policies change. Keep accounts on the provider's free plan to avoid paid overages; use provider-side spending controls. There is no cross-provider fallback, automatic account rotation, or bypass of usage limits. Free-tier study text may be retained or used for training by providers; OpenRouter forwards to third-party model hosts. All providers preserve S-Bud's server-verified file-only mode.

Official references checked **2026-11-29**:

| Provider | Access category | Official reference |
| --- | --- | --- |
| OpenRouter | Zero-priced free variants/router, quota-limited | [Free variants and paid-fallback warning](https://openrouter.ai/docs/guides/routing/model-variants/free) |
| Groq | Eligible Free Plan; account/model limits apply | [Models](https://console.groq.com/docs/models), [limits](https://console.groq.com/docs/rate-limits) |
| Gemini | Free tier for selected models/projects; paid-tier billing differs | [Pricing and data use](https://ai.google.dev/gemini-api/docs/pricing) |
| Cloudflare | 10,000 Neurons/day on Workers Free; paid plans can bill overages | [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), [compatible endpoint](https://developers.cloudflare.com/workers-ai/configuration/open-ai-compatibility/) |
| Cohere | Limited evaluation keys; not production free access | [Key types and limits](https://docs.cohere.com/docs/rate-limits) |
| Cerebras | $5 / 30-day trial with verified payment method, not recurring free quota | [Trial conditions and limits](https://inference-docs.cerebras.ai/support/rate-limits) |

The native provider allowlist, presets, validated exact-model IDs and custom slot live in `src/ai-models.js`; custom model IDs are validated and bound to the verified session, not taken from individual chat requests. Model availability depends on the provider/account and may change over time. Choosing a different model really changes the upstream model identifier. Provider adapters remove UI-only assistant greetings, normalize user-led conversation histories, bound input, allow larger reasoning/answer budgets, normalize response text, use timeouts, and report authorization, credit/rate-limit, retired-model, empty/truncated-response, and network failures without exposing upstream bodies or credentials. A connected key means a provider credential is present, not that every listed model is accessible. Use **Test selected model** in AI settings for a small real inference check (provider usage/limits apply). Explicitly selected but disconnected models show a reconnect warning instead of silently substituting local chat. No live inference is verified by automated tests: provider calls are mocked and a valid user key is still required.

**Network requirement:** the host must allow outbound requests to `api.openai.com`, `api.anthropic.com`, `generativelanguage.googleapis.com`, `integrate.api.nvidia.com`, `openrouter.ai`, `api.groq.com`, `api.cloudflare.com`, `api.cohere.ai`, and/or `api.cerebras.ai`, plus any selected custom provider host. This Arena sandbox restricts outbound access to those hosts, and no real provider key was supplied, so paid/live-provider responses have not been verified here. Native request/response formats and selection are covered with mocked adapter and browser tests. No model is falsely shown as connected when setup fails. Deploy to a host with provider network access for live tutoring.

## Install on a phone or desktop

Use **Install app** in the header or **Take the crew with you** in the sidebar.

- **Chrome / Edge desktop:** use the browser’s address-bar install icon or menu → Install S-Bud.
- **Android Chrome:** browser menu → Install app / Add to Home screen.
- **iPhone / iPad Safari:** Share → Add to Home Screen; keep Open as Web App enabled if offered.
- In an embedded preview, open the app in its **own browser tab** first. Browser install prompts are not reliable in iframes.

This is an **installable Progressive Web App**, not an APK, EXE, or App Store package. No native-store publication is claimed. It needs HTTPS (localhost is allowed for development), a supported browser, and the production build. The manifest includes standalone display mode, 192/512px icons, a maskable icon, and an Apple touch icon.

### Offline behavior

The production build generates a content-versioned service worker that precaches the app shell, fonts, dynamic document parsers, PDF worker, 3D module, artwork, and manifest. **API requests, keys, and chat are never cached.** Old app caches are removed when the new worker activates after old windows close.

Once the initial cache finishes, saved syllabi, starter lessons, source-based local chat, flashcards, progress, and focus tools work offline, including an offline reload. AI and some browser speech services require internet. Installation does not sync data across devices or transfer it between browser profiles; clearing site data removes local work. Refreshing ends an active focus timer.

## Study tools

- **Talking lessons and messages:** browser TTS, selectable base voice, persona-dependent delivery, individual playback, optional auto-spoken replies, and microphone transcription where supported. Speech services depend on browser/OS, permission, and connectivity.
- **Syllabus import:** PDF, DOCX, TXT, Markdown, or pasted text, parsed in the browser. Original documents are not uploaded to the server.
- **Roadmap:** heading extraction, topic search, subject filters, source viewer, and clear chapter-only handling.
- **Starter library:** six curated science/maths lessons with explanations, analogies, equations, quick checks, and flashcards.
- **Flashcards:** topic selection, flip-to-reveal, familiar/revisit choices, repeat decks, and saved self-reported familiarity.
- **Focus:** 15/25/45-minute timers, pause/reset, a floating timer, and actual recorded study time. Delayed background-tab ticks are compensated.
- **Progress:** explored topics, focus minutes/sessions, cards reviewed, seven-day chart, and recent wins. Metrics start at zero.
- **Preferences:** learner name, voice, tutor/model choice, and confirmation-protected reset of syllabus/progress.
- **Local persistence:** a guest ID is required; no cloud account or database is needed. Name, voice, tutor/model choice, syllabus, and progress use an isolated device-local guest workspace (encrypted for password-protected guests). The last eight conversations (up to 40 messages each, bounded by an overall size limit) are retained in that same guest workspace.
- **Responsive UI:** mobile drawer, keyboard-operable controls, focus-trapped dialogs, live chat announcements, self-hosted fonts, and reduced-motion handling.

### Source honesty and limits

Local mode is **not generative AI**: it uses curated lessons or rearranges retrieved source excerpts with the chosen teaching structure. It does not invent textbook content from topic names. A heading-only upload yields a roadmap and study prompts, not fabricated explanations, flashcard answers, or verified quizzes. Connected AI can supply extra general-knowledge explanations, labeled separately from uploaded material.

Limits: **8 MB** per upload, **100 PDF pages**, **180,000 extracted characters**, **24 detected topics**, **50,000 characters of API context**, and **24 conversation messages per request**. Scanned/image-only PDFs require external OCR. Long document context is ranked for relevance rather than sent in full.

### Public deployment precautions

The backend validates model IDs and payloads, limits context size, requires a custom client header for session-key mutations, applies same-site cookies and per-IP request limits, caps session count/lifetime, and times out upstream calls. **Before a public multi-user deployment, add authentication, durable/distributed rate limits, provider spend budgets, HTTPS enforcement at the proxy, and an appropriate privacy policy.** Local in-memory sessions are for a single-node workspace; Vercel uses encrypted-cookie sessions across instances. Request limits remain best-effort and instance-local, not distributed abuse protection. This deployment does not include shared provider keys, accounts, or public access to a paid AI quota. Browser speech can involve the browser vendor’s remote services. AI questions share conversation and selected study excerpts with the chosen provider.

## Tests

```sh
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

For production offline tests, build first and then run:

```sh
npm run build
PWA_TEST=1 npm run test:e2e
```

Playwright starts the production server automatically, or reuses an existing local server outside CI. `.github/workflows/ci.yml` runs locked dependency installation, unit/API-session tests, a production build, and browser/offline tests on every push and pull request. CI exercises the lightweight illustrated fallback; real WebGL rendering can be checked separately. Node.js 22 is pinned in `.nvmrc`.

The suite covers parser/source fidelity, all four teaching methods, respect/source prompts, all three native provider formats with mocked responses, failure handling, selection persistence, model/tutor propagation, no local key persistence, install-prompt handling, device-specific installation instructions, offline caching/reload, upload formats, local chat, quiz feedback, timers, cards, preferences, and mobile layout.

An existing Chromium binary can be selected with `CHROMIUM_PATH=/path/to/chromium`. `E2E_NO_WEBGL=1` exercises the illustrated fallback on headless machines; WebGL rendering can be smoke-tested without that flag. PDF and DOCX fixtures contain synthetic ecology notes only.

## Structure

```text
src/App.jsx             Dashboard, study room, upload, progress, settings
src/tutors.js           Cast, pedagogy, local persona replies, narration
src/TutorScene.jsx      Lazy-loaded procedural Three.js character
src/TutorAvatar.jsx     Original sculpted SVG portraits
src/TutorExperience.jsx Personality lab, cast cards, dimensional hero
src/ModelPanel.jsx      Provider/model selection and session connection
src/InstallApp.jsx      Real install prompt and platform instructions
src/ai-models.js        Shared model allowlist
src/study.js            Lessons, syllabus parser, source retrieval
free-models.mjs         Bounded, cached discovery of zero-priced OpenRouter variants
src/upgrade.css         Personality studio visual design
ai.mjs                  Native server-side AI provider adapters
app.mjs                 Shared Express API
server.mjs              Local static/dev frontend and listener
api/index.js            Vercel serverless API entry
session-store.mjs       Memory/encrypted-cookie session storage
vercel.json             Vercel build, API rewrites, PWA headers
pwa-build.mjs           Versioned offline service worker build plugin
public/                 Manifest, app icons, favicon
tests/                  Unit and browser tests with small fixtures
```

## Deploy on Vercel

Use the existing project, the Vite preset, `npm ci`, `npm run build`, output `dist`, and Node.js 22. `vercel.json` serves the frontend as static assets and forwards `/api/*` to the exported Express app; there is no long-running listener in the function. The API function has a 60-second limit; provider calls time out earlier.

Set **SESSION_ENCRYPTION_KEY** as a sensitive server-only environment variable for production (and preview if used). Generate a fresh 32-byte base64url value with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. Never prefix it with `VITE_` or commit it. All instances must use the same value; rotating it invalidates all session cookies. Vercel connections fail closed if the secret is missing. No database is required.

Provider keys are optional: users can connect their own keys through AI settings. Leave server-managed provider variables unset on a public personal deployment unless you intentionally provide paid access and have authentication, distributed limits, and spending controls. Local studying and uploads work without an AI key.

After deploying, check `/`, `/api/status` (JSON with `sessionStorage: "encrypted-cookie"`), `/sw.js`, and `/manifest.webmanifest`. Make sure Vercel Deployment Protection permits access to the intended production URL. Browser uploads and progress remain local to the device; deploying does not sync them.

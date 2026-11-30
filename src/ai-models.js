// Public metadata only; credentials are always handled by the backend.
export const PROVIDERS = [
  {
    id: "openai",
    name: "OpenAI",
    env: "OPENAI_API_KEY",
    endpoint: "https://api.openai.com/v1/chat/completions",
    kind: "paid",
    note: "Paid API; a ChatGPT subscription does not include API credits.",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    env: "ANTHROPIC_API_KEY",
    kind: "paid",
    note: "Paid API; a Claude subscription does not include API credits.",
  },
  {
    id: "google",
    name: "Google Gemini",
    env: "GEMINI_API_KEY",
    kind: "free-tier",
    signup: "https://aistudio.google.com/api-keys",
    docs: "https://ai.google.dev/gemini-api/docs/pricing",
    note: "Free tier on eligible models/accounts. Select a free-tier project; paid-tier keys can incur charges. Free-tier content may be used to improve Google products.",
  },
  {
    id: "nvidia",
    name: "NVIDIA",
    env: "NVIDIA_API_KEY",
    endpoint: "https://integrate.api.nvidia.com/v1/chat/completions",
    kind: "credits",
    signup: "https://build.nvidia.com/",
    docs: "https://build.nvidia.com/",
    note: "Hosted API Catalog access depends on your account's trial credits, quota, and model access; not unlimited free use.",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    env: "OPENROUTER_API_KEY",
    endpoint: "https://openrouter.ai/api/v1/chat/completions",
    kind: "free-models",
    signup: "https://openrouter.ai/settings/keys",
    docs: "https://openrouter.ai/docs/guides/routing/model-variants/free",
    note: "Only the free router and :free variants are offered here. No paid fallback. Free-model quotas and upstream availability apply. OpenRouter forwards your study text to upstream providers; review their data policies.",
  },
  {
    id: "groq",
    name: "Groq",
    env: "GROQ_API_KEY",
    endpoint: "https://api.groq.com/openai/v1/chat/completions",
    kind: "free-tier",
    signup: "https://console.groq.com/keys",
    docs: "https://console.groq.com/docs/rate-limits",
    note: "Use a Free Plan account if available to you; per-model/account rate limits apply. Paid Developer-plan usage can be billed. Check your dashboard before connecting.",
  },
  {
    id: "cloudflare",
    name: "Cloudflare Workers AI",
    env: "CLOUDFLARE_API_TOKEN",
    kind: "free-tier",
    signup: "https://dash.cloudflare.com/",
    docs: "https://developers.cloudflare.com/workers-ai/platform/pricing/",
    note: "Workers Free includes a daily 10,000-Neuron allocation shared across your account's models. Workers Paid can bill overages. Requires an account ID and API token with Workers AI Read access.",
  },
  {
    id: "cohere",
    name: "Cohere",
    env: "COHERE_API_KEY",
    endpoint: "https://api.cohere.ai/compatibility/v1/chat/completions",
    kind: "evaluation",
    signup: "https://dashboard.cohere.com/api-keys",
    docs: "https://docs.cohere.com/docs/rate-limits",
    note: "Free evaluation keys are limited (currently 1,000 calls/month); for personal evaluation, not production service. Production keys are paid.",
  },
  {
    id: "cerebras",
    name: "Cerebras",
    env: "CEREBRAS_API_KEY",
    endpoint: "https://api.cerebras.ai/v1/chat/completions",
    kind: "trial",
    signup: "https://cloud.cerebras.ai/",
    docs: "https://inference-docs.cerebras.ai/support/rate-limits",
    note: "Limited $5 / 30-day trial after adding a verified payment method, not a permanent free tier. Check remaining trial balance; paid plans can charge.",
  },
  {
    id: "custom",
    name: "Custom API",
    kind: "custom",
    note: "Pricing is controlled by your chosen provider.",
  },
];
export const NATIVE_PROVIDER_IDS = PROVIDERS.filter(
  (p) => p.id !== "custom",
).map((p) => p.id);
export const FREE_ACCESS_LABELS = {
  "free-models": "FREE MODELS",
  "free-tier": "FREE TIER AVAILABLE",
  evaluation: "EVALUATION ONLY",
  trial: "LIMITED TRIAL",
  credits: "ACCOUNT QUOTA",
  paid: "PAID API",
  custom: "PROVIDER PRICING",
};

export const MODEL_CATALOG = [
  {
    id: "openai-mini",
    provider: "openai",
    model: "gpt-4.1-mini",
    name: "GPT-4.1 mini",
    company: "OpenAI",
    note: "Quick, balanced explanations",
    mark: "◎",
    color: "#478f7b",
  },
  {
    id: "openai-4o",
    provider: "openai",
    model: "gpt-4o",
    name: "GPT-4o",
    company: "OpenAI",
    note: "Versatile, detailed tutoring",
    mark: "◎",
    color: "#478f7b",
  },
  {
    id: "claude-sonnet",
    provider: "anthropic",
    model: "claude-sonnet-4-5",
    name: "Claude Sonnet 4.5",
    company: "Anthropic",
    note: "Thoughtful, step-by-step reasoning",
    mark: "✳",
    color: "#c08365",
  },
  {
    id: "gemini-flash",
    provider: "google",
    model: "gemini-2.5-flash",
    name: "Gemini 2.5 Flash",
    company: "Google",
    note: "Fast explanations and examples",
    mark: "✦",
    color: "#6b8bd8",
  },
  {
    id: "nvidia-llama",
    provider: "nvidia",
    model: "meta/llama-3.3-70b-instruct",
    name: "Llama 3.3 70B",
    company: "NVIDIA",
    note: "Hosted on NVIDIA API Catalog",
    mark: "◈",
    color: "#76b900",
  },
  {
    id: "openrouter-free",
    provider: "openrouter",
    model: "openrouter/free",
    name: "Free models · Auto router",
    company: "OpenRouter",
    note: "Routes only to free models · one key",
    mark: "◇",
    color: "#7759bd",
  },
  ...[
    ["groq-oss-20b", "openai/gpt-oss-20b", "GPT-OSS 20B"],
    ["groq-oss-120b", "openai/gpt-oss-120b", "GPT-OSS 120B"],
    ["groq-qwen", "qwen/qwen3.8-27b", "Qwen 3.8 27B"],
  ].map(([id, model, name]) => ({
    id,
    model,
    name,
    provider: "groq",
    company: "Groq",
    note: "Free-plan quota where eligible",
    mark: "ϟ",
    color: "#dc683c",
  })),
  ...[
    ["gemini-hydrogen", "gemini-4-hydrogen", "Gemini 4 Hydrogen"],
    ["gemini-38-flash", "gemini-3.8-flash", "Gemini 3.8 Flash"],
    ["gemini-36-flash", "gemini-3.6-flash", "Gemini 3.6 Flash"],
    ["gemini-35-lite", "gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite"],
  ].map(([id, model, name]) => ({
    id,
    model,
    name,
    provider: "google",
    company: "Google",
    note: "Eligible free-tier projects · quotas apply",
    mark: "✦",
    color: "#6b8bd8",
  })),
  ...[
    ["cf-llama-8b", "@cf/meta/llama-3.1-8b-instruct", "Llama 3.1 8B"],
    [
      "cf-llama-8b-fast",
      "@cf/meta/llama-3.1-8b-instruct-fp8-fast",
      "Llama 3.1 8B Fast",
    ],
    [
      "cf-llama-70b",
      "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      "Llama 3.3 70B",
    ],
    ["cf-llama-1b", "@cf/meta/llama-3.2-1b-instruct", "Llama 3.2 1B"],
    ["cf-llama-3b", "@cf/meta/llama-3.2-3b-instruct", "Llama 3.2 3B"],
    ["cf-gemma", "@cf/google/gemma-3-12b-it", "Gemma 3 12B"],
    ["cf-qwen", "@cf/qwen/qwen3-30b-a3b-fp8", "Qwen3 30B A3B"],
    [
      "cf-qwen-coder",
      "@cf/qwen/qwen2.5-coder-32b-instruct",
      "Qwen2.5 Coder 32B",
    ],
    [
      "cf-deepseek",
      "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b",
      "DeepSeek R1 Distill Qwen 32B",
    ],
    [
      "cf-mistral",
      "@cf/mistralai/mistral-small-3.1-24b-instruct",
      "Mistral Small 3.1 24B",
    ],
    [
      "cf-granite",
      "@cf/ibm-granite/granite-4.0-h-micro",
      "Granite 4.0 H Micro",
    ],
    ["cf-glm", "@cf/zai-org/glm-4.7-flash", "GLM 4.7 Flash"],
  ].map(([id, model, name]) => ({
    id,
    model,
    name,
    provider: "cloudflare",
    company: "Cloudflare",
    note: "Shared daily Workers AI allocation",
    mark: "☁",
    color: "#d97930",
  })),
  ...[
    ["cohere-command-a", "command-a-03-2025", "Command A"],
    ["cohere-command-plus", "command-a-plus-05-2026", "Command A+"],
    ["cohere-command-r7b", "command-r7b-12-2024", "Command R7B"],
  ].map(([id, model, name]) => ({
    id,
    model,
    name,
    provider: "cohere",
    company: "Cohere",
    note: "Evaluation-key quota · not production",
    mark: "◒",
    color: "#52876d",
  })),
  ...[
    ["cerebras-oss", "gpt-oss-120b", "GPT-OSS 120B"],
    ["cerebras-qwen", "qwen-3.8-27b", "Qwen 3.8 27B"],
  ].map(([id, model, name]) => ({
    id,
    model,
    name,
    provider: "cerebras",
    company: "Cerebras",
    note: "Limited trial · payment method required",
    mark: "◉",
    color: "#b57458",
  })),
  {
    id: "custom",
    provider: "custom",
    model: "custom",
    name: "Custom model",
    company: "Custom provider",
    note: "Choose your API format",
    mark: "◇",
    color: "#7248c8",
  },
];
export function getModel(id) {
  return (
    MODEL_CATALOG.find((m) => m.id === id) ||
    openRouterModel(id) ||
    nativeModel(id) ||
    MODEL_CATALOG[0]
  );
}

// A dynamic model can only select a :free variant on the fixed OpenRouter host.
export function isOpenRouterFreeId(id) {
  return (
    typeof id === "string" &&
    id.length <= 180 &&
    /^openrouter:[A-Za-z0-9][A-Za-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*:free$/.test(
      id,
    )
  );
}
export function openRouterModel(id, name) {
  if (!isOpenRouterFreeId(id)) return null;
  return {
    ...MODEL_CATALOG.find((m) => m.id === "openrouter-free"),
    id,
    model: id.slice(11),
    name: typeof name === "string" ? name.slice(0, 160) : id.slice(11),
    note: "Free variant · quota and availability apply",
  };
}
export function isSupportedModel(id) {
  return (
    MODEL_CATALOG.some((m) => m.id === id) ||
    isOpenRouterFreeId(id) ||
    Boolean(nativeModel(id))
  );
}
export function validateCloudflareAccountId(value) {
  if (typeof value !== "string" || !/^[a-fA-F0-9]{32}$/.test(value))
    throw new Error(
      "Enter your 32-character Cloudflare account ID (not a URL).",
    );
  return value;
}

// Dynamic IDs select a model only, never an endpoint or provider. OpenRouter
// deliberately remains on its separate free-only path.
export function nativeModel(id, name) {
  if (typeof id !== "string" || id.length > 200) return null;
  const match =
    /^native:([a-z]+):([A-Za-z0-9@][A-Za-z0-9._:/@+-]{0,159})$/.exec(id);
  if (
    !match ||
    /^https?:/.test(match[2]) ||
    !NATIVE_PROVIDER_IDS.includes(match[1]) ||
    match[1] === "openrouter"
  )
    return null;
  const base = MODEL_CATALOG.find((m) => m.provider === match[1]);
  return {
    ...base,
    id,
    model: match[2],
    name: typeof name === "string" ? name.slice(0, 160) : match[2],
    note: "Exact provider model · account access and pricing apply",
  };
}
export function providerModel(provider, model, name) {
  if (typeof model !== "string") return null;
  const preset = MODEL_CATALOG.find(
    (m) => m.provider === provider && m.model === model,
  );
  return preset || nativeModel(`native:${provider}:${model}`, name);
}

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
    id: "nvidia-llama", provider: "nvidia", model: "meta/llama-3.3-70b-instruct",
    name: "Llama 3.3 70B", company: "NVIDIA",
    note: "Hosted on NVIDIA API Catalog", mark: "◈", color: "#76b900",
  },
  {
    id: "custom", provider: "custom", model: "custom",
    name: "Custom model", company: "Custom provider",
    note: "Choose your API format", mark: "◇", color: "#7248c8",
  },
];
export function getModel(id) {
  return MODEL_CATALOG.find((m) => m.id === id) || MODEL_CATALOG[0];
}

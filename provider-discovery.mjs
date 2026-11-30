import { providerModel } from "./src/ai-models.js";

// Only fixed native hosts. No caller-supplied URL is ever accepted here.
const ENDPOINTS = {
  openai: "https://api.openai.com/v1/models",
  anthropic: "https://api.anthropic.com/v1/models?limit=100",
  google:
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
  nvidia: "https://integrate.api.nvidia.com/v1/models",
  groq: "https://api.groq.com/openai/v1/models",
  cerebras: "https://api.cerebras.ai/v1/models",
};
export const DISCOVERABLE_PROVIDERS = Object.keys(ENDPOINTS);
export async function discoverProviderModels({
  provider,
  apiKey,
  fetchImpl = fetch,
}) {
  if (!ENDPOINTS[provider])
    throw new Error(
      "Account model discovery is not supported by this adapter. Select a preset or enter an exact native model ID.",
    );
  if (!apiKey)
    throw new Error(
      "Connect this provider or enter its API key before loading account models.",
    );
  const headers =
    provider === "google"
      ? { "x-goog-api-key": apiKey }
      : provider === "anthropic"
        ? { "x-api-key": apiKey, "anthropic-version": "2023-06-01" }
        : { Authorization: `Bearer ${apiKey}` };
  let response;
  try {
    response = await fetchImpl(ENDPOINTS[provider], {
      headers,
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new Error(
      "Could not load account models. Check the provider connection and retry; presets and exact model IDs remain available.",
    );
  }
  if (!response.ok)
    throw new Error(
      response.status === 401 || response.status === 403
        ? "The provider denied model-list access. Check your API credential and permissions."
        : `Model discovery failed (HTTP ${response.status}). Try again or enter an exact model ID.`,
    );
  // Native APIs are trusted endpoints, but bound their responses before parsing.
  const text = await response.text();
  if (text.length > 2000000)
    throw new Error(
      "The provider model list was too large. Enter an exact model ID instead.",
    );
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("The provider returned an unreadable model list.");
  }
  const rows = provider === "google" ? data.models : data.data;
  if (!Array.isArray(rows))
    throw new Error("The provider returned an unsupported model list.");
  const seen = new Set();
  const models = rows
    .flatMap((row) => {
      if (!row || row.active === false) return [];
      const id =
        provider === "google" ? row.name?.replace(/^models\//, "") : row.id;
      if (typeof id !== "string" || seen.has(id)) return [];
      if (
        provider === "google" &&
        !row.supportedGenerationMethods?.includes("generateContent")
      )
        return [];
      if (
        provider === "openai" &&
        (!/^(gpt-|chatgpt-|o[134](?:-|$))/.test(id) ||
          /audio|realtime|transcribe|tts|search|image|instruct/.test(id))
      )
        return [];
      if (
        /embed|whisper|speech|rerank|guard|moderation|reward|dall-e|flux|diffusion/i.test(
          id,
        )
      )
        return [];
      const model = providerModel(
        provider,
        id,
        row.displayName || row.display_name,
      );
      if (!model) return [];
      seen.add(id);
      return [{ ...model, discovered: true }];
    })
    .slice(0, 100);
  return {
    provider,
    models,
    fetchedAt: new Date().toISOString(),
    warning:
      "Listed by the provider, not inference-verified. Access, chat compatibility, pricing and quota can differ by model. Test the exact model before studying.",
  };
}

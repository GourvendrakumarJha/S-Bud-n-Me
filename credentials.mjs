import { NATIVE_PROVIDER_IDS as NATIVE_PROVIDERS } from "./src/ai-models.js";
export const CUSTOM_CREDENTIAL_LIMIT = 2000;

// Normalize credentials without placing secrets in protocol configuration.
// The selected custom adapter decides the API-key header; access tokens use Bearer.
export function connectionCredential({
  provider,
  authType = "api-key",
  apiKey,
  accessToken,
} = {}) {
  const custom = provider === "custom";
  if (
    (!custom && !NATIVE_PROVIDERS.includes(provider)) ||
    !["api-key", "bearer-token"].includes(authType) ||
    (!custom && authType !== "api-key")
  ) {
    throw new Error("Choose a supported provider and authentication type.");
  }
  const bearer = authType === "bearer-token";
  const value = bearer ? accessToken : apiKey;
  const other = bearer ? apiKey : accessToken;
  const maxLength = custom ? CUSTOM_CREDENTIAL_LIMIT : 500;
  if (
    other !== undefined ||
    typeof value !== "string" ||
    value.length > maxLength + 16 ||
    /[\x00-\x1f\x7f]/.test(value)
  ) {
    throw new Error(
      "Enter one valid API key or access token, without control characters.",
    );
  }
  const credential = bearer
    ? value.trim().replace(/^Bearer(?: +|$)/i, "")
    : value.trim();
  if (
    credential.length < (custom ? 1 : 16) ||
    credential.length > maxLength ||
    !(bearer ? /^[A-Za-z0-9._~+\/-]+=*$/ : /^[\x21-\x7e]+$/).test(credential)
  ) {
    throw new Error(
      bearer
        ? "Enter a valid access token (raw token or Bearer followed by the token), up to 2000 characters."
        : `Enter a valid API key, up to ${maxLength} characters.`,
    );
  }
  return credential;
}

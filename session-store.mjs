import {
  NATIVE_PROVIDER_IDS,
  validateCloudflareAccountId,
} from "./src/ai-models.js";
import { CUSTOM_CREDENTIAL_LIMIT } from "./credentials.mjs";
import { validateCustomProvider } from "./custom-provider.mjs";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";

export const SESSION_AGE = 4 * 60 * 60 * 1000;
export const REMEMBERED_SESSION_AGE = 30 * 24 * 60 * 60 * 1000;
const COOKIE = "sbud_session";
const PROVIDERS = [...NATIVE_PROVIDER_IDS, "custom"];

// Serverless instances share no memory: authenticated encryption lets a session
// survive cold starts without putting plaintext API keys in browser storage.
export function createSessionStore({ env = process.env, now = Date.now } = {}) {
  const secret = env.SESSION_ENCRYPTION_KEY;
  const encryptionKey = secret ? Buffer.from(secret, "base64url") : null;
  if (encryptionKey && encryptionKey.length !== 32)
    throw new Error(
      "SESSION_ENCRYPTION_KEY must encode 32 random bytes as base64url.",
    );
  const memory = new Map();
  const mode = encryptionKey
    ? "encrypted-cookie"
    : env.VERCEL
      ? "unavailable"
      : "memory";
  function read(req) {
    const id = req.headers.cookie
      ?.split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(`${COOKIE}=`))
      ?.slice(COOKIE.length + 1);
    if (!id) return { id: null, session: null };
    if (mode === "encrypted-cookie") {
      try {
        if (id.length > 3800) return { id: null, session: null };
        const parts = id.split(".");
        if (parts.length !== 3) throw new Error("Invalid session");
        const [iv, tag, data] = parts.map((p) => Buffer.from(p, "base64url"));
        if (iv.length !== 12 || tag.length !== 16)
          throw new Error("Invalid session");
        const decipher = createDecipheriv("aes-256-gcm", encryptionKey, iv);
        decipher.setAAD(Buffer.from("sbud-session-v1"));
        decipher.setAuthTag(tag);
        const session = JSON.parse(
          Buffer.concat([decipher.update(data), decipher.final()]).toString(
            "utf8",
          ),
        );
        if (
          session.version !== 1 ||
          !Number.isFinite(session.expires) ||
          session.expires <= now() ||
          session.expires >
            now() +
              (session.remember === true
                ? REMEMBERED_SESSION_AGE
                : SESSION_AGE) ||
          !session.keys ||
          Array.isArray(session.keys) ||
          Object.keys(session.keys).some(
            (p) =>
              !PROVIDERS.includes(p) ||
              typeof session.keys[p] !== "string" ||
              session.keys[p].length >
                (p === "custom" ? CUSTOM_CREDENTIAL_LIMIT : 500),
          )
        )
          throw new Error("Expired or invalid session");
        if (session.cloudflareAccountId)
          session.cloudflareAccountId = validateCloudflareAccountId(
            session.cloudflareAccountId,
          );
        if (session.custom)
          session.custom = validateCustomProvider(session.custom);
        if (session.keys.custom && !session.custom)
          throw new Error("Missing custom provider");
        return { id, session };
      } catch {
        return { id: null, session: null };
      }
    }
    const session = memory.get(id);
    if (!session || session.expires <= now()) {
      clearTimeout(session?.timer);
      memory.delete(id);
      return { id: null, session: null };
    }
    return { id, session };
  }
  function save(
    req,
    res,
    keys,
    custom,
    { cloudflareAccountId, remember = false, verified = {} } = {},
  ) {
    if (mode === "unavailable")
      throw new Error(
        "Session-key connections need SESSION_ENCRYPTION_KEY configured on this host. Server-managed provider keys still work.",
      );
    if (typeof remember !== "boolean")
      throw new Error("Choose a valid remember-connection setting.");
    if (remember && mode !== "encrypted-cookie")
      throw new Error(
        "Remembered connections require SESSION_ENCRYPTION_KEY on this server. Turn off Remember to use a temporary connection.",
      );
    const age = remember ? REMEMBERED_SESSION_AGE : SESSION_AGE;
    const session = { version: 1, keys, remember, expires: now() + age };
    // At most one last-tested model per provider keeps protected cookies bounded.
    session.verified = Object.fromEntries(
      Object.entries(verified)
        .filter(
          ([p, v]) =>
            PROVIDERS.includes(p) &&
            typeof v?.model === "string" &&
            v.model.length <= 160 &&
            Number.isFinite(v.at),
        )
        .slice(0, PROVIDERS.length),
    );
    if (cloudflareAccountId)
      session.cloudflareAccountId =
        validateCloudflareAccountId(cloudflareAccountId);
    if (custom) session.custom = validateCustomProvider(custom);
    if (keys.custom && !session.custom)
      throw new Error("Missing custom provider configuration.");
    let id;
    if (encryptionKey) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);
      cipher.setAAD(Buffer.from("sbud-session-v1"));
      const data = Buffer.concat([
        cipher.update(JSON.stringify(session), "utf8"),
        cipher.final(),
      ]);
      id = [iv, cipher.getAuthTag(), data]
        .map((p) => p.toString("base64url"))
        .join(".");
      if (id.length > 3800)
        throw new Error(
          "These credentials exceed the secure session cookie capacity. Disconnect existing session keys, then connect this provider alone, or use a shorter credential.",
        );
    } else {
      const previous = read(req);
      if (!previous.session && memory.size >= 1000)
        throw new Error("Connection capacity reached. Try again later.");
      id = previous.id || randomBytes(32).toString("hex");
      clearTimeout(previous.session?.timer);
      session.timer = setTimeout(() => memory.delete(id), SESSION_AGE);
      session.timer.unref();
      memory.set(id, session);
    }
    res.cookie(COOKIE, id, {
      httpOnly: true,
      sameSite: "strict",
      secure:
        Boolean(env.VERCEL) ||
        req.secure ||
        req.headers["x-forwarded-proto"] === "https",
      maxAge: age,
      path: "/api",
    });
    return { id, session };
  }
  function clear(req, res) {
    const { id, session } = read(req);
    if (id) {
      clearTimeout(session?.timer);
      memory.delete(id);
    }
    res.clearCookie(COOKIE, {
      path: "/api",
      httpOnly: true,
      sameSite: "strict",
      secure:
        Boolean(env.VERCEL) ||
        req.secure ||
        req.headers["x-forwarded-proto"] === "https",
    });
  }
  return { read, save, clear, mode, available: mode !== "unavailable" };
}

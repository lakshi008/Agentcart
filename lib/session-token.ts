import crypto from "crypto";
import fs from "fs";
import path from "path";

const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

// In production the secret MUST come from APP_SECRET. Anyone who knows it can
// forge a login cookie for any user, so it never lives in the repo.
// In development it's generated once into data/.session-secret (gitignored)
// so sessions survive dev-server restarts.
let memorySecret: string | null = null;

function getSecret(): string {
  if (process.env.APP_SECRET) return process.env.APP_SECRET;

  if (process.env.NODE_ENV === "production") {
    throw new Error("APP_SECRET is not set. Generate one and add it to your environment (see .env.example).");
  }

  const secretPath = path.join(process.cwd(), "data", ".session-secret");
  try {
    if (fs.existsSync(secretPath)) return fs.readFileSync(secretPath, "utf-8").trim();
    const generated = crypto.randomBytes(32).toString("hex");
    fs.mkdirSync(path.dirname(secretPath), { recursive: true });
    fs.writeFileSync(secretPath, generated);
    return generated;
  } catch {
    // Read-only filesystem in dev: use a random per-process secret.
    // Sessions won't survive a restart, but nothing guessable is used.
    memorySecret ??= crypto.randomBytes(32).toString("hex");
    return memorySecret;
  }
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payload).digest("hex");
}

export function createSessionToken(userId: string): string {
  const payload = JSON.stringify({ uid: userId, exp: Date.now() + SESSION_MAX_AGE * 1000 });
  const encoded = Buffer.from(payload).toString("base64url");
  const signature = sign(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): string | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  if (sign(encoded) !== signature) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf-8"));
    if (typeof payload.uid !== "string" || typeof payload.exp !== "number") return null;
    if (Date.now() > payload.exp) return null;
    return payload.uid;
  } catch {
    return null;
  }
}

export const SESSION_COOKIE = "agentcart_session";
export const SESSION_MAX_AGE_SECONDS = SESSION_MAX_AGE;

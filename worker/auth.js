// Admin authentication: one shared password exchanged for an HMAC-signed,
// HttpOnly session cookie. The password is stored as a salted PBKDF2 hash in
// the ADMIN_PASSWORD_HASH secret (set it with `npm run set-admin-password`).
// A plain ADMIN_PASSWORD secret still works as a fallback (used by .dev.vars).
import { HttpError } from "./http.js";

const COOKIE = "blt_admin";
const SESSION_TTL_S = 60 * 60 * 12; // 12 hours

const enc = new TextEncoder();

function b64url(bytes) {
  let s = "";
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(str) {
  const s = atob(str.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

function hasPassword(env) {
  return Boolean(env.ADMIN_PASSWORD_HASH || env.ADMIN_PASSWORD);
}

function requireSecrets(env) {
  if (!hasPassword(env) || !env.SESSION_SECRET) {
    throw new HttpError(503, "Admin access is not configured. Set ADMIN_PASSWORD_HASH and SESSION_SECRET.");
  }
}

/** Format: pbkdf2-sha256$<iterations>$<salt b64url>$<hash b64url> (see scripts/set-admin-password.mjs). */
async function pbkdf2Matches(stored, candidate) {
  const [scheme, iter, saltB64, hashB64] = String(stored).trim().split("$");
  if (scheme !== "pbkdf2-sha256" || !iter || !saltB64 || !hashB64) {
    throw new HttpError(503, "ADMIN_PASSWORD_HASH is malformed. Run `npm run set-admin-password` again.");
  }
  const expected = fromB64url(hashB64);
  const key = await crypto.subtle.importKey("raw", enc.encode(String(candidate ?? "")), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromB64url(saltB64), iterations: Number(iter) },
    key,
    expected.length * 8,
  );
  return crypto.subtle.timingSafeEqual(bits, expected);
}

/** Constant-time password comparison (hash both sides so lengths match). */
export async function passwordMatches(env, candidate) {
  requireSecrets(env);
  if (env.ADMIN_PASSWORD_HASH) return pbkdf2Matches(env.ADMIN_PASSWORD_HASH, candidate);
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(String(candidate ?? ""))),
    crypto.subtle.digest("SHA-256", enc.encode(env.ADMIN_PASSWORD)),
  ]);
  return crypto.subtle.timingSafeEqual(a, b);
}

export async function createSessionCookie(env, request) {
  requireSecrets(env);
  const payload = b64url(enc.encode(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + SESSION_TTL_S })));
  const sig = b64url(await crypto.subtle.sign("HMAC", await hmacKey(env.SESSION_SECRET), enc.encode(payload)));
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${payload}.${sig}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_S}${secure}`;
}

export function clearSessionCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

function readCookie(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}

export async function isAuthenticated(env, request) {
  if (!hasPassword(env) || !env.SESSION_SECRET) return false;
  const raw = readCookie(request, COOKIE);
  if (!raw || !raw.includes(".")) return false;
  const [payload, sig] = raw.split(".");
  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(env.SESSION_SECRET),
      fromB64url(sig),
      enc.encode(payload),
    );
    if (!ok) return false;
    const { exp } = JSON.parse(new TextDecoder().decode(fromB64url(payload)));
    return typeof exp === "number" && exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

export async function requireAdmin(env, request) {
  if (!(await isAuthenticated(env, request))) throw new HttpError(401, "Please sign in.");
}

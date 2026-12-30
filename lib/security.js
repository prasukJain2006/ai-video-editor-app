import crypto from "crypto";
import { ensureSchema } from "./db.js";

// ---------- request body with size cap ----------
export async function readJson(req, maxBytes = 16384) {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) {
    const e = new Error("Request bahut badi hai.");
    e.status = 413;
    throw e;
  }
  const text = await req.text();
  if (text.length > maxBytes) {
    const e = new Error("Request bahut badi hai.");
    e.status = 413;
    throw e;
  }
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    const e = new Error("Galat request format hai.");
    e.status = 400;
    throw e;
  }
}

// ---------- CSRF: mutating API calls must come from our own origin ----------
export function originOk(req) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients send no Origin; cookie+JSON still required
  try {
    const host = req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function clientIp(req) {
  // On Vercel, x-forwarded-for is set by the platform edge.
  const xff = req.headers.get("x-forwarded-for") || "";
  const ip = xff.split(",")[0].trim();
  return ip || req.headers.get("x-real-ip") || "unknown";
}

// ---------- DB-backed fixed-window rate limiting ----------
// Works across serverless instances because counters live in Postgres.
// Honest limit: fixed window allows up to 2x burst across a window edge,
// and IP-based limits can be bypassed with many IPs; per-account limits
// (email/token/user keys) are the real brute-force defence.
export function windowStart(nowMs, windowSeconds) {
  const w = windowSeconds * 1000;
  return new Date(Math.floor(nowMs / w) * w).toISOString();
}

export async function rateLimit(key, limit, windowSeconds) {
  try {
    const sql = await ensureSchema();
    const keyHash = crypto.createHash("sha256").update(key).digest("hex");
    const ws = windowStart(Date.now(), windowSeconds);
    const rows = await sql`
      INSERT INTO rate_limits (key_hash, window_start, count)
      VALUES (${keyHash}, ${ws}, 1)
      ON CONFLICT (key_hash, window_start)
      DO UPDATE SET count = rate_limits.count + 1
      RETURNING count`;
    // opportunistic cleanup of old windows (cheap, indexed by PK prefix scan is avoided; small table)
    if (Math.random() < 0.02) {
      await sql`DELETE FROM rate_limits WHERE window_start < NOW() - INTERVAL '2 days'`.catch(() => {});
    }
    return rows[0].count <= limit;
  } catch {
    // If the limiter itself fails (DB down), the request will fail later anyway;
    // fail closed for auth safety is wrong here because DB is required for auth too.
    return true;
  }
}

export function tooMany() {
  return new Response(
    JSON.stringify({ error: "Bahut zyada try ho gaya. Thodi der baad dobara try karo." }),
    { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "60", "Cache-Control": "no-store" } }
  );
}

// ---------- input validation ----------
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function cleanEmail(v) {
  const email = String(v || "").toLowerCase().trim();
  return email.length <= 254 && EMAIL_RE.test(email) ? email : null;
}
export function cleanText(v, max) {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length <= max ? t : null;
}

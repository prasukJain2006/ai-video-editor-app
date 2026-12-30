import crypto from "crypto";

// AES-256-GCM encryption for Instagram access tokens at rest.
// Key: TOKEN_ENCRYPTION_KEY env var, 32 bytes as base64 (preferred) or 64-char hex.
export function encryptionConfigured() {
  try { loadKey(); return true; } catch { return false; }
}

function loadKey() {
  const raw = process.env.TOKEN_ENCRYPTION_KEY || "";
  let key = null;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) key = Buffer.from(raw, "hex");
  else {
    try { key = Buffer.from(raw, "base64"); } catch { key = null; }
  }
  if (!key || key.length !== 32) {
    const e = new Error("TOKEN_ENCRYPTION_KEY sahi nahi hai (32-byte base64 key chahiye).");
    e.code = "SETUP";
    throw e;
  }
  return key;
}

export function encryptSecret(plain) {
  const key = loadKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(":");
}

export function decryptSecret(stored) {
  const key = loadKey();
  const parts = String(stored || "").split(":");
  if (parts.length !== 4 || parts[0] !== "v1") throw new Error("Stored token format galat hai.");
  const [, ivB64, tagB64, encB64] = parts;
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(encB64, "base64")), decipher.final()]).toString("utf8");
}

// Remove anything that looks like a token/secret from text before logging/showing.
export function scrub(text) {
  let s = String(text ?? "");
  for (const v of [process.env.META_APP_SECRET, process.env.GEMINI_API_KEY, process.env.TOKEN_ENCRYPTION_KEY]) {
    if (v && v.length >= 8) s = s.split(v).join("[redacted]");
  }
  s = s.replace(/access_token=[^&\s"']+/gi, "access_token=[redacted]");
  s = s.replace(/client_secret=[^&\s"']+/gi, "client_secret=[redacted]");
  s = s.replace(/\bIGQVJ[A-Za-z0-9_-]{10,}\b/g, "[redacted-token]");
  s = s.replace(/\bEAA[A-Za-z0-9_-]{20,}\b/g, "[redacted-token]");
  return s.slice(0, 500);
}

import crypto from "crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32Encode(buf) {
  let bits = 0, val = 0, out = "";
  for (const b of buf) {
    val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(val << (5 - bits)) & 31];
  return out;
}
export function base32Decode(str) {
  let bits = 0, val = 0; const out = [];
  for (const c of str.replace(/=+$/, "").toUpperCase()) {
    const i = B32.indexOf(c); if (i < 0) continue;
    val = (val << 5) | i; bits += 5;
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(out);
}
export function newTotpSecret() {
  return base32Encode(crypto.randomBytes(20));
}
function totpAt(secret, counter) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", base32Decode(secret)).update(msg).digest();
  const off = h[h.length - 1] & 15;
  const code = ((h[off] & 127) << 24) | (h[off + 1] << 16) | (h[off + 2] << 8) | h[off + 3];
  return String(code % 1e6).padStart(6, "0");
}
export function verifyTotp(secret, code) {
  // Returns the matched counter (for replay protection) or -1.
  if (!secret || !/^\d{6}$/.test(String(code || ""))) return -1;
  const counter = Math.floor(Date.now() / 30000);
  for (const d of [-1, 0, 1]) {
    const expected = Buffer.from(totpAt(secret, counter + d));
    const given = Buffer.from(String(code));
    if (expected.length === given.length && crypto.timingSafeEqual(expected, given))
      return counter + d;
  }
  return -1;
}
export function otpauthUrl(email, secret) {
  return `otpauth://totp/${encodeURIComponent("AI Video Editor:" + email)}?secret=${secret}&issuer=${encodeURIComponent("AI Video Editor")}&digits=6&period=30`;
}
export function newRecoveryCodes() {
  // 10 random bytes = 80 bits per code (old 40-bit codes still verify; they are hashed at rest)
  return Array.from({ length: 8 }, () =>
    crypto.randomBytes(10).toString("hex").toUpperCase().replace(/(.{5})/g, "$1-").replace(/-$/, ""));
}

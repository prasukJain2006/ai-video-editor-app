import { ensureSchema } from "../../../../lib/db.js";
import QRCode from "qrcode";
import { verifyPassword, DUMMY_HASH, createToken, sha256, json, err } from "../../../../lib/auth.js";
import { newTotpSecret, otpauthUrl, newRecoveryCodes } from "../../../../lib/totp.js";
import { readJson, originOk, clientIp, rateLimit, tooMany, cleanEmail } from "../../../../lib/security.js";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    if (!originOk(req)) return json({ error: "Galat request hai." }, 403);
    const { email, password } = await readJson(req);
    const clean = cleanEmail(email);
    const ip = clientIp(req);
    // Per-account + per-IP limits stop password brute-force / credential stuffing.
    if (!(await rateLimit(`login-ip:${ip}`, 30, 900))) return tooMany();
    if (clean && !(await rateLimit(`login-acct:${clean}`, 10, 900))) return tooMany();
    if (!clean || typeof password !== "string" || password.length > 128)
      return json({ error: "Email ya password galat hai." }, 401);
    const sql = await ensureSchema();
    const rows = await sql`SELECT * FROM users WHERE email = ${clean}`;
    const user = rows[0];
    // Always run scrypt (dummy hash if no user / Google-only account) to avoid timing enumeration.
    const okPw = verifyPassword(password, user?.password_hash || DUMMY_HASH);
    if (!user || !user.password_hash || !okPw)
      return json({ error: "Email ya password galat hai." }, 401);
    if (user.totp_enabled) {
      const setupToken = await createToken(user.id, "totp", 10 / 1440); // 10 minutes
      return json({ needTotp: true, setupToken });
    }
    // Account created but two-step never finished: restart setup with a fresh
    // secret/codes instead of letting a password-only session in.
    const secret = newTotpSecret();
    await sql`UPDATE users SET totp_secret = ${secret}, last_totp_counter = 0 WHERE id = ${user.id}`;
    await sql`DELETE FROM recovery_codes WHERE user_id = ${user.id}`;
    const codes = newRecoveryCodes();
    for (const c of codes)
      await sql`INSERT INTO recovery_codes (user_id, code_hash) VALUES (${user.id}, ${sha256(c)})`;
    const setupToken = await createToken(user.id, "setup", 10 / 1440);
    const qr = await QRCode.toDataURL(otpauthUrl(user.email, secret), { width: 280 });
    return json({ setupToken, qr, recoveryCodes: codes });
  } catch (e) { return err(e); }
}

import QRCode from "qrcode";
import { ensureSchema } from "../../../../lib/db.js";
import { hashPassword, createToken, sha256, json, err } from "../../../../lib/auth.js";
import { newTotpSecret, otpauthUrl, newRecoveryCodes } from "../../../../lib/totp.js";
import { readJson, originOk, clientIp, rateLimit, tooMany, cleanEmail, cleanText } from "../../../../lib/security.js";

export const dynamic = "force-dynamic";

export async function POST(req) {
  try {
    if (!originOk(req)) return json({ error: "Galat request hai." }, 403);
    if (!(await rateLimit(`signup:${clientIp(req)}`, 5, 3600))) return tooMany();
    const { name, email, password } = await readJson(req);
    const clean = cleanEmail(email);
    const cleanName = name ? cleanText(name, 80) : null;
    if (!clean || typeof password !== "string" || password.length < 10 || password.length > 128)
      return json({ error: "Sahi email aur 10-128 character ka password chahiye." }, 400);
    if (name && cleanName === null) return json({ error: "Naam bahut lamba hai." }, 400);
    const sql = await ensureSchema();
    const secret = newTotpSecret();
    let user;
    try {
      const rows = await sql`INSERT INTO users (email, name, password_hash, totp_secret)
        VALUES (${clean}, ${cleanName}, ${hashPassword(password)}, ${secret})
        RETURNING id, email`;
      user = rows[0];
    } catch (e) {
      if (String(e.message).includes("duplicate"))
        return json({ error: "Ye email pehle se registered hai. Login karo, ya Instagram se login karo." }, 409);
      throw e;
    }
    const codes = newRecoveryCodes();
    for (const c of codes)
      await sql`INSERT INTO recovery_codes (user_id, code_hash) VALUES (${user.id}, ${sha256(c)})`;
    const setupToken = await createToken(user.id, "setup", 10 / 1440); // 10 minutes
    const qr = await QRCode.toDataURL(otpauthUrl(user.email, secret), { width: 280 });
    return json({ setupToken, qr, recoveryCodes: codes });
  } catch (e) { return err(e); }
}

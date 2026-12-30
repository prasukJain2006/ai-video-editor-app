import { ensureSchema } from "../../../../lib/db.js";
import { userFromToken, createToken, sessionCookie, sha256, json, err } from "../../../../lib/auth.js";
import { verifyTotp } from "../../../../lib/totp.js";
import { readJson, originOk, clientIp, rateLimit, tooMany } from "../../../../lib/security.js";

export const dynamic = "force-dynamic";

// Verifies TOTP (or recovery code) for both first-time setup and login.
export async function POST(req) {
  try {
    if (!originOk(req)) return json({ error: "Galat request hai." }, 403);
    const { setupToken, code } = await readJson(req);
    if (typeof setupToken !== "string" || typeof code !== "string" || code.length > 40)
      return json({ error: "Code galat hai." }, 401);
    // Brute-force defence: few tries per token and per IP.
    if (!(await rateLimit(`verify-token:${sha256(setupToken)}`, 5, 600))) return tooMany();
    if (!(await rateLimit(`verify-ip:${clientIp(req)}`, 20, 600))) return tooMany();
    const sql = await ensureSchema();
    let user = await userFromToken(setupToken, "setup");
    const isSetup = Boolean(user);
    if (!user) user = await userFromToken(setupToken, "totp");
    if (!user) return json({ error: "Session expire ho gaya. Dobara login karo." }, 401);

    let ok = false;
    const counter = verifyTotp(user.totp_secret, code.trim());
    if (counter >= 0 && counter > Number(user.last_totp_counter || 0)) {
      ok = true;
      // Replay protection: a code can never be used twice.
      await sql`UPDATE users SET last_totp_counter = ${counter} WHERE id = ${user.id}`;
    }
    if (!ok) {
      // Atomic single-use recovery code consumption.
      const rows = await sql`UPDATE recovery_codes SET used = TRUE
        WHERE id = (SELECT id FROM recovery_codes
          WHERE user_id = ${user.id}
            AND code_hash = ${sha256(code.trim().toUpperCase())}
            AND used = FALSE LIMIT 1)
        RETURNING id`;
      ok = Boolean(rows[0]);
    }
    if (!ok) return json({ error: "Code galat hai. Authenticator app ka 6-digit code daalo." }, 401);
    if (isSetup) await sql`UPDATE users SET totp_enabled = TRUE WHERE id = ${user.id}`;
    await sql`DELETE FROM sessions WHERE token_hash = ${sha256(setupToken)}`;
    await sql`DELETE FROM sessions WHERE user_id = ${user.id} AND expires_at <= NOW()`;
    const token = await createToken(user.id);
    return json({ ok: true, user: { email: user.email, name: user.name } }, 200, { "Set-Cookie": sessionCookie(token) });
  } catch (e) { return err(e); }
}

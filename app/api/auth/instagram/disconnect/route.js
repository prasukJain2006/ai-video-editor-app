import { ensureSchema } from "../../../../../lib/db.js";
import { currentUser, json, err } from "../../../../../lib/auth.js";
import { originOk } from "../../../../../lib/security.js";

export const dynamic = "force-dynamic";

// Disconnect: stored (encrypted) Instagram token delete ho jata hai.
export async function POST(req) {
  try {
    if (!originOk(req)) return json({ error: "Galat request hai." }, 403);
    const user = await currentUser(req);
    if (!user) return json({ error: "Pehle login karo." }, 401);
    const sql = await ensureSchema();
    await sql`DELETE FROM instagram_accounts WHERE user_id = ${user.id}`;
    return json({ ok: true });
  } catch (e) { return err(e); }
}

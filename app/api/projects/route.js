import { ensureSchema } from "../../../lib/db.js";
import { currentUser, json, err } from "../../../lib/auth.js";
import { readJson, originOk, rateLimit, tooMany, cleanText } from "../../../lib/security.js";

export const dynamic = "force-dynamic";

// Saved projects: edit plan (segments, captions, style) save hota hai.
// Video files device par hi rehti hain — project kholne par wahi file
// dobara select karke edit reconnect hota hai.
export async function GET(req) {
  try {
    const user = await currentUser(req);
    if (!user) return json({ error: "Pehle login karo." }, 401);
    const sql = await ensureSchema();
    const rows = await sql`SELECT id, title, niche, data, created_at, updated_at
      FROM projects WHERE user_id = ${user.id} ORDER BY updated_at DESC LIMIT 50`;
    return json({ projects: rows });
  } catch (e) { return err(e); }
}

export async function POST(req) {
  try {
    if (!originOk(req)) return json({ error: "Galat request hai." }, 403);
    const user = await currentUser(req);
    if (!user) return json({ error: "Pehle login karo." }, 401);
    if (!(await rateLimit(`project-save:${user.id}`, 60, 3600))) return tooMany();
    const body = await readJson(req, 262144);
    const title = cleanText(body.title, 120) || "Untitled project";
    const niche = cleanText(body.niche, 60);
    const data = body.data && typeof body.data === "object" ? body.data : {};
    const sql = await ensureSchema();
    if (body.id) {
      const rows = await sql`UPDATE projects SET title = ${title}, niche = ${niche},
        data = ${JSON.stringify(data)}::jsonb, updated_at = NOW()
        WHERE id = ${Number(body.id)} AND user_id = ${user.id}
        RETURNING id, title, niche, data, created_at, updated_at`;
      if (!rows[0]) return json({ error: "Project nahi mila." }, 404);
      return json({ project: rows[0] });
    }
    const count = await sql`SELECT COUNT(*)::int AS c FROM projects WHERE user_id = ${user.id}`;
    if (count[0].c >= 50) return json({ error: "50 projects ki limit ho gayi. Purana delete karo." }, 400);
    const rows = await sql`INSERT INTO projects (user_id, title, niche, data)
      VALUES (${user.id}, ${title}, ${niche}, ${JSON.stringify(data)}::jsonb)
      RETURNING id, title, niche, data, created_at, updated_at`;
    return json({ project: rows[0] });
  } catch (e) { return err(e); }
}

export async function DELETE(req) {
  try {
    if (!originOk(req)) return json({ error: "Galat request hai." }, 403);
    const user = await currentUser(req);
    if (!user) return json({ error: "Pehle login karo." }, 401);
    const body = await readJson(req, 4096);
    const sql = await ensureSchema();
    await sql`DELETE FROM projects WHERE id = ${Number(body.id)} AND user_id = ${user.id}`;
    return json({ ok: true });
  } catch (e) { return err(e); }
}

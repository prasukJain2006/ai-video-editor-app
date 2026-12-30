import { currentUser, json, err } from "../../../../lib/auth.js";
import { dbConfigured } from "../../../../lib/db.js";
import { getInstagramAccount, publicIgAccount, instagramConfigured } from "../../../../lib/instagram.js";
import { geminiConfigured } from "../../../../lib/gemini.js";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const setup = {
      db: dbConfigured(),
      gemini: geminiConfigured(),
      instagram: instagramConfigured(),
    };
    if (!setup.db) return json({ user: null, setup });
    const user = await currentUser(req);
    if (!user) return json({ user: null, setup });
    const ig = await getInstagramAccount(user.id).catch(() => null);
    return json({
      user: {
        email: user.email, name: user.name,
        hasPassword: Boolean(user.password_hash),
        totpEnabled: Boolean(user.totp_enabled),
      },
      instagram: publicIgAccount(ig),
      setup,
    });
  } catch (e) { return err(e); }
}

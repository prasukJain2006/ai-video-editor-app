import { json } from "../../../lib/auth.js";
import { dbConfigured } from "../../../lib/db.js";
import { instagramConfigured } from "../../../lib/instagram.js";
import { geminiConfigured } from "../../../lib/gemini.js";

export const dynamic = "force-dynamic";

// Public booleans only — never values. UI uses this to show honest setup-pending states.
export async function GET() {
  return json({
    db: dbConfigured(),
    gemini: geminiConfigured(),
    instagram: instagramConfigured(),
  });
}

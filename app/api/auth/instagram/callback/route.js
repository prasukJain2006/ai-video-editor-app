import crypto from "crypto";
import { ensureSchema } from "../../../../../lib/db.js";
import { createToken, sessionCookie, currentUser } from "../../../../../lib/auth.js";
import {
  instagramConfigured, appUrl, exchangeCode, discoverInstagramAccount, saveInstagramAccount,
} from "../../../../../lib/instagram.js";
import { scrub } from "../../../../../lib/crypto.js";
import { rateLimit, clientIp } from "../../../../../lib/security.js";

export const dynamic = "force-dynamic";

function back(base, code, extraHeaders = {}) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return new Response(null, {
    status: 302,
    headers: {
      Location: `${base}/?ig=${code}`,
      "Set-Cookie": `ig_oauth_state=; HttpOnly; Path=/api/auth/instagram; Max-Age=0; SameSite=Lax${secure}`,
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export async function GET(req) {
  const base = appUrl(req) || new URL(req.url).origin;
  try {
    if (!instagramConfigured()) return back(base, "setup-pending");
    if (!(await rateLimit(`ig-callback:${clientIp(req)}`, 20, 900))) return back(base, "too-many");

    const url = new URL(req.url);
    const igError = url.searchParams.get("error");
    if (igError) {
      // User ne mana kiya ya Instagram ne roka — saaf message, koi fake login nahi.
      console.error("IG OAuth error:", scrub(url.searchParams.get("error_description") || igError));
      return back(base, igError === "access_denied" ? "denied" : "error");
    }
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state") || "";

    // CSRF state check (constant-time)
    const cookie = req.headers.get("cookie") || "";
    const m = cookie.match(/(?:^|;\s*)ig_oauth_state=([^;]+)/);
    let saved = "";
    try { saved = decodeURIComponent(m?.[1] || ""); } catch { saved = ""; }
    const [savedState, intent] = saved.split(".");
    const a = Buffer.from(state), b = Buffer.from(savedState || "");
    if (!code || !savedState || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return back(base, "bad-state");
    }

    const { token, expiresAt } = await exchangeCode(req, code);
    const profile = await discoverInstagramAccount(token);
    if (!profile?.igUserId) return back(base, "no-ig-account");

    const sql = await ensureSchema();
    const existing = await sql`SELECT user_id FROM instagram_accounts WHERE ig_user_id = ${profile.igUserId}`;
    const linkedUserId = existing[0]?.user_id || null;

    if (intent && intent.startsWith("link:")) {
      // Must still be logged in as the same user who started linking.
      const user = await currentUser(req);
      const wantId = Number((intent || "").split(":")[1]);
      if (!user || user.id !== wantId) return back(base, "login-first");
      if (linkedUserId && linkedUserId !== user.id) return back(base, "already-linked");
      await saveInstagramAccount(user.id, profile, token, expiresAt);
      return back(base, "linked");
    }

    // Login intent: existing Instagram account -> usi account me login.
    // Naya hai to alag Instagram account banta hai. Email/name se kabhi
    // silently auto-link nahi hota.
    let userId = linkedUserId;
    let created = false;
    if (!userId) {
      const rows = await sql`INSERT INTO users (email, name, password_hash)
        VALUES (NULL, ${profile.name || profile.username}, NULL) RETURNING id`;
      userId = rows[0].id;
      created = true;
    }
    await saveInstagramAccount(userId, profile, token, expiresAt);
    const session = await createToken(userId);
    const headers = new Headers({
      Location: `${base}/?ig=${created ? "created" : "logged-in"}`,
      "Cache-Control": "no-store",
    });
    headers.append("Set-Cookie", `ig_oauth_state=; HttpOnly; Path=/api/auth/instagram; Max-Age=0; SameSite=Lax${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
    headers.append("Set-Cookie", sessionCookie(session));
    return new Response(null, { status: 302, headers });
  } catch (e) {
    console.error("IG callback failed:", scrub(e?.message || "unknown"));
    return back(base, "error");
  }
}

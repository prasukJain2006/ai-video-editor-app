import crypto from "crypto";
import { currentUser } from "../../../../../lib/auth.js";
import { instagramConfigured, authorizeUrl, appUrl } from "../../../../../lib/instagram.js";
import { rateLimit, clientIp } from "../../../../../lib/security.js";

export const dynamic = "force-dynamic";

// GET: begins Instagram OAuth. Intent is decided server-side:
// - logged-in user  -> link Instagram to this account
// - logged-out      -> login / create separate Instagram account (never auto-link by email/name)
export async function GET(req) {
  const base = appUrl(req) || new URL(req.url).origin;
  if (!instagramConfigured()) {
    return Response.redirect(`${base}/?ig=setup-pending`, 302);
  }
  if (!(await rateLimit(`ig-start:${clientIp(req)}`, 20, 900))) {
    return Response.redirect(`${base}/?ig=too-many`, 302);
  }
  const user = await currentUser(req).catch(() => null);
  const state = crypto.randomBytes(24).toString("hex");
  const intent = user ? `link:${user.id}` : "login";
  const cookieVal = `${state}.${intent}`;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return new Response(null, {
    status: 302,
    headers: {
      Location: authorizeUrl(req, state),
      "Set-Cookie": `ig_oauth_state=${encodeURIComponent(cookieVal)}; HttpOnly; Path=/api/auth/instagram; Max-Age=600; SameSite=Lax${secure}`,
      "Cache-Control": "no-store",
    },
  });
}

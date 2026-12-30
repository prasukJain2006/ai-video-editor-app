import { ensureSchema } from "./db.js";
import { encryptSecret, decryptSecret, encryptionConfigured, scrub } from "./crypto.js";

export const IG_SCOPES = "instagram_business_basic,instagram_business_manage_insights";
export const IG_REDIRECT_PATH = "/api/auth/instagram/callback";

export function instagramConfigured() {
  return Boolean(process.env.INSTAGRAM_APP_ID && process.env.INSTAGRAM_APP_SECRET && encryptionConfigured());
}

// Exact public origin. APP_URL wins so the redirect_uri registered in Meta
// always matches byte-for-byte; request origin is only a local-dev fallback.
export function appUrl(req) {
  const env = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  if (env) return env;
  if (req) {
    const host = req.headers.get("host");
    const proto = req.headers.get("x-forwarded-proto") || (host?.startsWith("localhost") ? "http" : "https");
    if (host) return `${proto}://${host}`;
  }
  return "";
}

export function redirectUri(req) {
  return `${appUrl(req)}${IG_REDIRECT_PATH}`;
}

export function authorizeUrl(req, state) {
  const u = new URL("https://www.instagram.com/oauth/authorize");
  u.searchParams.set("client_id", process.env.INSTAGRAM_APP_ID);
  u.searchParams.set("redirect_uri", redirectUri(req));
  u.searchParams.set("scope", IG_SCOPES);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("state", state);
  return u.toString();
}

async function igFetch(url, opts = {}) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.error) {
    const msg = data?.error?.message || data?.error_message || `Instagram API error ${res.status}`;
    const e = new Error(scrub(msg));
    e.status = res.status;
    e.igCode = data?.error?.code;
    throw e;
  }
  return data;
}

// code -> short-lived token -> long-lived token (~60 days)
export async function exchangeCode(req, code) {
  const body = new URLSearchParams({
    client_id: process.env.INSTAGRAM_APP_ID,
    client_secret: process.env.INSTAGRAM_APP_SECRET,
    grant_type: "authorization_code",
    redirect_uri: redirectUri(req),
    code,
  });
  const short = await igFetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  // short: { access_token, user_id, permissions }
  const longUrl = new URL("https://graph.instagram.com/access_token");
  longUrl.searchParams.set("grant_type", "ig_exchange_token");
  longUrl.searchParams.set("client_secret", process.env.INSTAGRAM_APP_SECRET);
  longUrl.searchParams.set("access_token", short.access_token);
  let token = short.access_token;
  let expiresIn = 3600;
  try {
    const long = await igFetch(longUrl.toString());
    token = long.access_token || token;
    expiresIn = long.expires_in || expiresIn;
  } catch (e) {
    // Short-lived token still works for the first session; log scrubbed reason.
    console.error("IG long-lived exchange failed:", scrub(e.message));
  }
  return { token, igUserId: String(short.user_id || ""), expiresAt: new Date(Date.now() + expiresIn * 1000) };
}

export async function fetchProfile(token) {
  const u = new URL("https://graph.instagram.com/me");
  u.searchParams.set("fields", "user_id,username,name,account_type,profile_picture_url,followers_count,follows_count,media_count");
  const data = await igFetch(u.toString(), { headers: { Authorization: `Bearer ${token}` } });
  return {
    igUserId: String(data.user_id || data.id || ""),
    username: data.username || null,
    name: data.name || null,
    accountType: data.account_type || null,
    profilePictureUrl: data.profile_picture_url || null,
    followersCount: data.followers_count ?? null,
    followsCount: data.follows_count ?? null,
    mediaCount: data.media_count ?? null,
  };
}

export async function saveInstagramAccount(userId, profile, token, expiresAt) {
  const sql = await ensureSchema();
  const enc = encryptSecret(token);
  await sql`INSERT INTO instagram_accounts
    (user_id, ig_user_id, username, name, account_type, profile_picture_url,
     followers_count, follows_count, media_count, token_encrypted, token_expires_at, updated_at)
    VALUES (${userId}, ${profile.igUserId}, ${profile.username}, ${profile.name}, ${profile.accountType},
     ${profile.profilePictureUrl}, ${profile.followersCount}, ${profile.followsCount}, ${profile.mediaCount},
     ${enc}, ${expiresAt.toISOString()}, NOW())
    ON CONFLICT (ig_user_id) DO UPDATE SET
     username = EXCLUDED.username, name = EXCLUDED.name, account_type = EXCLUDED.account_type,
     profile_picture_url = EXCLUDED.profile_picture_url, followers_count = EXCLUDED.followers_count,
     follows_count = EXCLUDED.follows_count, media_count = EXCLUDED.media_count,
     token_encrypted = EXCLUDED.token_encrypted, token_expires_at = EXCLUDED.token_expires_at,
     updated_at = NOW()`;
}

export async function getInstagramAccount(userId) {
  const sql = await ensureSchema();
  const rows = await sql`SELECT * FROM instagram_accounts WHERE user_id = ${userId} ORDER BY updated_at DESC LIMIT 1`;
  return rows[0] || null;
}

export function publicIgAccount(row) {
  if (!row) return null;
  return {
    username: row.username, name: row.name, accountType: row.account_type,
    profilePictureUrl: row.profile_picture_url, followersCount: row.followers_count,
    followsCount: row.follows_count, mediaCount: row.media_count,
    tokenExpiresAt: row.token_expires_at, connectedAt: row.connected_at,
  };
}

// Returns a usable token, refreshing first if expiry is near (<7 days left,
// token at least 24h old per Meta rules — refresh endpoint enforces that).
export async function usableToken(row) {
  let token = decryptSecret(row.token_encrypted);
  const exp = row.token_expires_at ? new Date(row.token_expires_at).getTime() : 0;
  if (exp && exp - Date.now() < 7 * 864e5 && exp > Date.now()) {
    try {
      const u = new URL("https://graph.instagram.com/refresh_access_token");
      u.searchParams.set("grant_type", "ig_refresh_token");
      u.searchParams.set("access_token", token);
      const data = await igFetch(u.toString());
      if (data.access_token) {
        token = data.access_token;
        const sql = await ensureSchema();
        await sql`UPDATE instagram_accounts SET token_encrypted = ${encryptSecret(token)},
          token_expires_at = ${new Date(Date.now() + (data.expires_in || 5184000) * 1000).toISOString()},
          updated_at = NOW() WHERE id = ${row.id}`;
      }
    } catch (e) {
      console.error("IG token refresh failed:", scrub(e.message));
    }
  }
  return token;
}

export async function fetchMedia(token, limit = 25) {
  const u = new URL("https://graph.instagram.com/me/media");
  u.searchParams.set("fields", "id,caption,media_type,media_product_type,media_url,permalink,timestamp,like_count,comments_count");
  u.searchParams.set("limit", String(limit));
  const data = await igFetch(u.toString(), { headers: { Authorization: `Bearer ${token}` } });
  return Array.isArray(data.data) ? data.data : [];
}

export async function fetchInsights(token, media) {
  const isVideo = media.media_type === "VIDEO" || media.media_product_type === "REELS";
  const metrics = isVideo ? "reach,saved,shares,views" : "reach,saved,shares";
  const u = new URL(`https://graph.instagram.com/${encodeURIComponent(media.id)}/insights`);
  u.searchParams.set("metric", metrics);
  const data = await igFetch(u.toString(), { headers: { Authorization: `Bearer ${token}` } });
  const out = {};
  for (const m of data.data || []) {
    const v = m.values?.[0]?.value ?? m.total_value?.value;
    if (typeof v === "number") out[m.name] = v;
  }
  return out;
}

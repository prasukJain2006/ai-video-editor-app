import { ensureSchema } from "./db.js";
import { encryptSecret, decryptSecret, encryptionConfigured, scrub } from "./crypto.js";

// Meta Instagram API with Unified Login (Facebook Login for Business +
// configuration). New Meta apps cannot use Instagram Login
// (graph.instagram.com OAuth), isliye login facebook.com dialog se hota hai
// aur data graph.facebook.com se aata hai. Configuration me sirf read-only
// permissions hain: instagram_basic + instagram_manage_insights.
export const GRAPH_VERSION = "v21.0";
const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
export const IG_REDIRECT_PATH = "/api/auth/instagram/callback";

export function instagramConfigured() {
  return Boolean(
    process.env.META_APP_ID && process.env.META_APP_SECRET &&
    process.env.META_CONFIG_ID && encryptionConfigured()
  );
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

// Unified Login authorize URL. Permissions scope param se nahi, Meta
// configuration (config_id) se aati hain.
export function authorizeUrl(req, state) {
  const u = new URL("https://www.facebook.com/dialog/oauth");
  u.searchParams.set("client_id", process.env.META_APP_ID);
  u.searchParams.set("config_id", process.env.META_CONFIG_ID);
  u.searchParams.set("redirect_uri", redirectUri(req));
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

function graphUrl(path, params = {}) {
  const u = new URL(`${GRAPH}${path}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
}

function bearer(token) {
  return { headers: { Authorization: `Bearer ${token}` } };
}

// code -> business integration system-user token. Ye token aksar expire
// nahi hota; expires_in aaye to expiry save karte hain, warna null.
export async function exchangeCode(req, code) {
  const data = await igFetch(graphUrl("/oauth/access_token", {
    client_id: process.env.META_APP_ID,
    client_secret: process.env.META_APP_SECRET,
    redirect_uri: redirectUri(req),
    code,
  }));
  if (!data.access_token) throw new Error("Meta se access token nahi mila.");
  const expiresAt = data.expires_in
    ? new Date(Date.now() + Number(data.expires_in) * 1000)
    : null;
  return { token: data.access_token, expiresAt };
}

function mapProfile(d) {
  if (!d) return null;
  return {
    igUserId: String(d.id || ""),
    username: d.username || null,
    name: d.name || null,
    accountType: d.account_type || null,
    profilePictureUrl: d.profile_picture_url || null,
    followersCount: d.followers_count ?? null,
    followsCount: d.follows_count ?? null,
    mediaCount: d.media_count ?? null,
  };
}

const PROFILE_FIELDS = "id,username,name,profile_picture_url,followers_count,follows_count,media_count";

// Token se juda Instagram account dhundo. Pehle assigned_instagram_accounts
// (Unified Login ka seedha rasta); khaali aaye to Page ke through
// instagram_business_account fallback. Dono khaali hon to null — caller
// saaf error dikhayega, kuch invent nahi hoga.
export async function discoverInstagramAccount(token) {
  const assigned = await igFetch(
    graphUrl("/me/assigned_instagram_accounts", { fields: PROFILE_FIELDS }),
    bearer(token)
  );
  const first = Array.isArray(assigned.data) ? assigned.data[0] : null;
  if (first?.id) return mapProfile(first);

  const pages = await igFetch(
    graphUrl("/me/accounts", { fields: `instagram_business_account{${PROFILE_FIELDS}}` }),
    bearer(token)
  );
  for (const page of pages.data || []) {
    if (page.instagram_business_account?.id) return mapProfile(page.instagram_business_account);
  }
  return null;
}

export async function fetchProfile(token, igUserId) {
  if (!igUserId) return discoverInstagramAccount(token);
  const data = await igFetch(
    graphUrl(`/${encodeURIComponent(igUserId)}`, { fields: PROFILE_FIELDS }),
    bearer(token)
  );
  return mapProfile(data);
}

export async function saveInstagramAccount(userId, profile, token, expiresAt) {
  const sql = await ensureSchema();
  const enc = encryptSecret(token);
  await sql`INSERT INTO instagram_accounts
    (user_id, ig_user_id, username, name, account_type, profile_picture_url,
     followers_count, follows_count, media_count, token_encrypted, token_expires_at, updated_at)
    VALUES (${userId}, ${profile.igUserId}, ${profile.username}, ${profile.name}, ${profile.accountType},
     ${profile.profilePictureUrl}, ${profile.followersCount}, ${profile.followsCount}, ${profile.mediaCount},
     ${enc}, ${expiresAt ? expiresAt.toISOString() : null}, NOW())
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

// System-user token ke liye refresh endpoint nahi hota aur token aksar
// expire bhi nahi hota. Token jaisa hai waisa do; invalid ho to API error
// caller ko saaf reconnect message me badal deta hai.
export async function usableToken(row) {
  return decryptSecret(row.token_encrypted);
}

export async function fetchMedia(token, igUserId, limit = 25) {
  const data = await igFetch(
    graphUrl(`/${encodeURIComponent(igUserId)}/media`, {
      fields: "id,caption,media_type,media_product_type,media_url,permalink,timestamp,like_count,comments_count",
      limit: String(limit),
    }),
    bearer(token)
  );
  return Array.isArray(data.data) ? data.data : [];
}

export async function fetchInsights(token, media) {
  const isVideo = media.media_type === "VIDEO" || media.media_product_type === "REELS";
  const metrics = isVideo ? "reach,saved,shares,views" : "reach,saved,shares";
  const data = await igFetch(
    graphUrl(`/${encodeURIComponent(media.id)}/insights`, { metric: metrics }),
    bearer(token)
  );
  const out = {};
  for (const m of data.data || []) {
    const v = m.values?.[0]?.value ?? m.total_value?.value;
    if (typeof v === "number") out[m.name] = v;
  }
  return out;
}

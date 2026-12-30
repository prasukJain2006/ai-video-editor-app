# CutKaro — AI Video Editor (Vercel version)

Raw videos upload karo, AI important hisse rakhega, captions lagayega, thumbnail banayega —
aur **Instagram login** ke baad tumhare asal profile (posts/reels/insights) ko dekhkar niche
auto-select karke suggestions dega.

Stack: Next.js 15 (App Router) + Neon Postgres + Gemini API + Instagram API with Instagram Login.
AI Prompt App wala hi proven pattern: email + mandatory authenticator 2FA + recovery codes,
rate limits, lockouts, TOTP replay protection, account deletion.

## Features
- **Instagram login** (OAuth, read-only scopes `instagram_business_basic` +
  `instagram_business_manage_insights`). Login se alag Instagram account banta hai;
  email account se link sirf logged-in rehte hue hota hai — kabhi silent auto-link nahi.
- **Email signup/login + mandatory two-step** (QR setup + 8 recovery codes).
- **Editor:** multiple video upload (files device par hi), AI keep/cut plan frames se,
  timed captions, hook/pacing scores, title + hashtags; manual trim/keep-cut/speed/order,
  9:16 / 1:1 / 16:9, filters, brightness/contrast, caption style, title overlay;
  **WebM export** captions ke saath (real-time recording).
- **Analyzer:** connected Instagram ka real analysis (profile + recent 25 media + insights
  jahan milein, evidence ke saath) aur alag labelled **bio-only** fallback.
- **Thumbnail maker:** photo/video frame, headline/subtext/badge, 5 templates,
  16:9 / 9:16 / 1:1 / 4:5, AI headlines, PNG/JPG download.
- **Ideas:** niche ke hisaab se 5 ready-to-shoot ideas.
- **Saved projects** (edit plan; video file device par), **account deletion**,
  Instagram disconnect (saved token delete).
- Public pages: `/` landing, `/privacy`, `/terms`, `/data-deletion`.

## Environment variables (Vercel → Settings → Environment Variables)

| Variable | Kahan se milega | Secret? |
|---|---|---|
| `DATABASE_URL` | Neon connection string. Apne Neon account me **naya database/project** banao (AI Prompt App wala DB reuse mat karo) → connection string copy karo | Haan |
| `GEMINI_API_KEY` | Google AI Studio (https://aistudio.google.com → Get API key, free tier) | Haan |
| `INSTAGRAM_APP_ID` | Meta dashboard → **AI Video Editor App** → Instagram API setup → wahan dikhne wala **Instagram App ID** (ye Facebook App ID `1742731364054749` se alag hota hai) | Nahi, par env me hi rakho |
| `INSTAGRAM_APP_SECRET` | Usi jagah dikhne wala **Instagram App Secret** — khud Vercel me paste karo, **chat/git me kabhi mat bhejo** | Haan |
| `TOKEN_ENCRYPTION_KEY` | Khud generate karo (neeche command) — Instagram tokens isi se AES-256-GCM encrypt hote hain. **Ek baar set karke badlo mat**, warna saved tokens padhe nahi jayenge (users ko dobara connect karna padega) | Haan |
| `APP_URL` | Deploy ke baad mila Vercel URL, bina trailing slash: `https://<project>.vercel.app` | Nahi |
| `NEXT_PUBLIC_APP_URL` | Wahi URL jo `APP_URL` me hai | Nahi |
| `GEMINI_MODEL` | Optional. Default `gemini-2.5-flash` (fallbacks: flash-lite, flash-latest) | Nahi |

`TOKEN_ENCRYPTION_KEY` generate karne ki command:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

Env vars na hon to app khulegi lekin saaf **setup-pending** dikhayegi — Instagram button
fake login nahi karega, AI/database wale kaam setup error denge.

## Deploy steps (Vercel)
1. Is folder ko GitHub repo me push karo (`.env` files push mat karna — `.gitignore` rokta hai).
2. https://vercel.com → Add New → Project → repo import karo. Framework: Next.js (auto-detect).
3. Upar wale env vars daalo. Pehle deploy par `APP_URL`/`NEXT_PUBLIC_APP_URL` khaali chhod
   sakte ho; deploy ke baad URL milte hi dono set karke **redeploy** karo.
4. Tables pehle use par khud ban jati hain (`CREATE TABLE IF NOT EXISTS`) — migration nahi chalana.

## Meta me registration (deploy ke BAAD, domain milte hi)

Meta dashboard → **AI Video Editor App** → Instagram API setup / Basic settings me ye exact
URLs daalo (`<domain>` = tumhara Vercel URL, jaise `ai-video-editor.vercel.app`):

| Jagah | Exact value |
|---|---|
| **Valid OAuth Redirect URI** (Instagram business login settings) | `https://<domain>/api/auth/instagram/callback` |
| **Privacy Policy URL** | `https://<domain>/privacy` |
| **Terms of Service URL** | `https://<domain>/terms` |
| **User Data Deletion URL** | `https://<domain>/data-deletion` |
| **App Domains** | `<domain>` (bina `https://` ke) |

Dhyaan do:
- Redirect URI **byte-for-byte exact** hona chahiye — trailing slash bhi nahi. Code
  `APP_URL` se redirect URI banata hai, isliye `APP_URL` aur Meta wali value ekdum same rakho.
- Abhi app **Unpublished** hai aur sirf app-role/tester accounts (jaise @prasuk__jain)
  Instagram login kar sakte hain. **Public users** ke liye baad me Meta **App Review**
  (Advanced Access) + **Business Verification** lagega — code uske liye ready hai,
  kuch submit nahi kiya gaya hai.
- Sirf read-only permissions hain. Meta ki suggested bundled configuration
  (ads/publish/comments/messages) **mat banao**.
- Instagram login sirf **Creator/Business (professional)** accounts ke liye hai.

## Local chalana
```bash
npm install
cp .env.example .env.local   # values bharo; APP_URL=http://localhost:3000
npm run dev                  # http://localhost:3000
npm test                     # token encryption tests
```
Local Instagram login test karne ke liye Meta me redirect URI
`http://localhost:3000/api/auth/instagram/callback` bhi add karna hoga
(Meta kabhi-kabhi localhost redirect nahi leta — tab Vercel preview/production URL par test karo).

## Security notes
- Password: scrypt hash. Session: httpOnly cookie, token DB me hash hokar save.
- Email login par mandatory TOTP two-step + recovery codes (hash me, ek baar use),
  code replay blocked, per-account + per-IP rate limits.
- Instagram OAuth me CSRF `state` check; token AES-256-GCM encrypted server par,
  client ko kabhi wapas nahi; disconnect/account-delete par token delete.
- Token expiry se pehle auto-refresh ki koshish hoti hai (long-lived token ~60 din).
- Saare secrets sirf env vars me; error messages/logs se token/secret scrub hota hai.
- Video files server par upload nahi hoti; AI ke liye sirf chhote frames jate hain.

# CutKaro — AI Video Editor (Vercel version)

Raw videos upload karo, AI important hisse rakhega, captions lagayega, thumbnail banayega —
aur **Instagram login** ke baad tumhare asal profile (posts/reels/insights) ko dekhkar niche
auto-select karke suggestions dega.

Stack: Next.js 15 (App Router) + Neon Postgres + Gemini API + Instagram API with Unified Login
(Facebook Login for Business + configuration — naye Meta apps me Instagram Login nahi milta).
AI Prompt App wala hi proven pattern: email + mandatory authenticator 2FA + recovery codes,
rate limits, lockouts, TOTP replay protection, account deletion.

## Features
- **Instagram login** (Meta Unified Login OAuth; configuration me sirf read-only
  permissions `instagram_basic` + `instagram_manage_insights`). Login se alag Instagram account banta hai;
  email account se link sirf logged-in rehte hue hota hai — kabhi silent auto-link nahi.
- **Email signup/login + mandatory two-step** (QR setup + 8 recovery codes).
- **Editor:** multiple video upload (files device par hi), AI keep/cut plan frames se,
  timed captions, hook/pacing scores, title + hashtags; manual trim/keep-cut/speed/order,
  9:16 / 1:1 / 16:9, filters, brightness/contrast, caption style, title overlay;
  **WebM export** captions ke saath (real-time recording).
- **Speech captions (Whisper-style):** video ki boli usi language me timed captions ban jati hai.
  Asal me ye **Gemini audio transcription** hai, OpenAI Whisper nahi (koi OpenAI key nahi hai).
  Audio device par 16kHz mono WAV chunks (90s) me nikalti hai, server par store nahi hoti,
  15 minute tak ki video. Script choice: asli script (Hindi = Devanagari) ya Hinglish Roman.
  7 caption style presets (alag fonts/colors/pill/outline), position/size/uppercase,
  pop/karaoke word-highlight/typewriter animation — preview aur WebM export dono me.
  Export limitation: canvas par glow/shadow preview se thoda halka dikh sakta hai.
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
| `META_APP_ID` | Meta dashboard → **AI Video Editor App** → App settings → Basic → **App ID** (`1742731364054749`) | Nahi, par env me hi rakho |
| `META_APP_SECRET` | Usi Basic settings page ka **App Secret** — khud Vercel me paste karo, **chat/git me kabhi mat bhejo** | Haan |
| `META_CONFIG_ID` | Facebook Login for Business **configuration ID** (neeche Meta registration checklist me banegi) | Nahi, par env me hi rakho |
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

## Meta me registration (Unified Login)

Login **Facebook Login for Business configuration** se hota hai. Meta dashboard →
**AI Video Editor App** me ye setup karo (`<domain>` = tumhara Vercel URL,
jaise `ai-video-editor-app-azure.vercel.app`):

1. **Configuration banao:** Facebook Login for Business → Configurations → Create.
   - Login variation: **General** (business integration system-user token).
   - Assets: **Instagram account required** select karo (user ko apna Instagram
     Creator/Business account chunna hoga).
   - Permissions: sirf **`instagram_basic`** aur **`instagram_manage_insights`**
     (read-only). Publish/comments/messages/ads wali permissions **mat** add karo,
     aur Meta ki suggested bundled configuration bhi mat banao.
   - Bani hui configuration ki **ID** copy karke Vercel env me `META_CONFIG_ID` daalo.
2. **Redirect URL:** Facebook Login for Business → Settings → **Valid OAuth Redirect URIs**
   me exact ye daalo:
   `https://<domain>/api/auth/instagram/callback`
3. **Basic settings** (App settings → Basic):
   | Jagah | Exact value |
   |---|---|
   | **Privacy Policy URL** | `https://<domain>/privacy` |
   | **Terms of Service URL** | `https://<domain>/terms` |
   | **User Data Deletion URL** | `https://<domain>/data-deletion` |
   | **App Domains** | `<domain>` (bina `https://` ke) |
4. **Website platform:** Basic settings me **Add Platform → Website** karke
   Site URL `https://<domain>` daalo.

Dhyaan do:
- Redirect URI **byte-for-byte exact** hona chahiye — trailing slash bhi nahi. Code
  `APP_URL` se redirect URI banata hai, isliye `APP_URL` aur Meta wali value ekdum same rakho.
- Env vars (`META_APP_ID`, `META_APP_SECRET`, `META_CONFIG_ID`) set karke **redeploy** karo,
  tabhi Instagram button setup-pending se asal login par jayega.
- Abhi app **Unpublished** hai aur sirf app-role/tester accounts (jaise @prasuk__jain)
  login kar sakte hain. **Public users** ke liye baad me Meta **App Review**
  (Advanced Access) + **Business Verification** lagega — code uske liye ready hai,
  kuch submit nahi kiya gaya hai.
- Instagram login sirf **Creator/Business (professional)** accounts ke liye hai,
  aur login ke time user ko wo Instagram account select karna hoga. Account na mile
  to app saaf error dikhata hai, fake login nahi.

## Local chalana
```bash
npm install
cp .env.example .env.local   # values bharo; APP_URL=http://localhost:3000
npm run dev                  # http://localhost:3000
npm test                     # token encryption tests
```
Local Instagram login test karne ke liye Meta me redirect URI
`http://localhost:3000/api/auth/instagram/callback` bhi add karna hoga
(Facebook login localhost par aam taur par chal jata hai; na chale to
Vercel production URL par test karo).

## Security notes
- Password: scrypt hash. Session: httpOnly cookie, token DB me hash hokar save.
- Email login par mandatory TOTP two-step + recovery codes (hash me, ek baar use),
  code replay blocked, per-account + per-IP rate limits.
- Instagram OAuth me CSRF `state` check; token AES-256-GCM encrypted server par,
  client ko kabhi wapas nahi; disconnect/account-delete par token delete.
- Unified Login ka system-user token aksar expire nahi hota; expiry mile to save hoti hai.
  Token invalid ho jaye to app saaf reconnect message deta hai.
- Saare secrets sirf env vars me; error messages/logs se token/secret scrub hota hai.
- Video files server par upload nahi hoti; AI ke liye sirf chhote frames jate hain.

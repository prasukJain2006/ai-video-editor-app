export const metadata = { title: "Privacy Policy — CutKaro AI Video Editor" };

export default function Privacy() {
  return (
    <main className="legal">
      <a className="back" href="/">← CutKaro home</a>
      <h1>Privacy Policy</h1>
      <p className="muted">Last updated: 31 December 2026 · Developer: Prasuk Builds</p>

      <h2>Hum kya data lete hain</h2>
      <ul>
        <li><b>Email account:</b> naam, email, password ka hash (asli password kabhi save nahi hota), two-step (authenticator) secret aur recovery codes ke hash.</li>
        <li><b>Instagram connect karne par:</b> tumhari permission se Instagram profile ki basic jaankari (username, naam, account type, profile photo, followers/following/media count), recent posts/reels ki jaankari (caption, type, time, likes, comments) aur available insights (reach, saves, shares, views). Ye sirf padha jata hai — hum tumhare Instagram par kuch post, comment ya message nahi karte.</li>
        <li><b>Instagram access token</b> encrypted (AES-256-GCM) server par save hota hai taaki dobara login na karna pade. Ye kabhi browser ko wapas nahi bheja jata.</li>
        <li><b>Projects:</b> tumhare edit plan (segments, captions, style settings) save hote hain. <b>Video files tumhare device par hi rehti hain</b> — server par upload nahi hoti. AI edit plan ke liye video ke kuch chhote frames analysis ke liye bheje jate hain, save nahi kiye jate.</li>
      </ul>

      <h2>Data ka istemal</h2>
      <p>Sirf app chalane ke liye: login, profile analysis, niche suggestions, video edit plan, captions aur ideas. Hum tumhara data bechte nahi hain aur ads ke liye istemal nahi karte.</p>

      <h2>Third-party services</h2>
      <ul>
        <li><b>Meta / Instagram API</b> — Instagram login aur profile data ke liye (tumhari permission se).</li>
        <li><b>Google Gemini API</b> — AI analysis, captions aur ideas ke liye (frames/text bheja jata hai).</li>
        <li><b>Neon (Postgres)</b> aur <b>Vercel</b> — database aur hosting.</li>
      </ul>

      <h2>Tumhara control</h2>
      <ul>
        <li>App ke andar <b>Instagram disconnect</b> karne se saved token turant delete ho jata hai.</li>
        <li><b>Account delete</b> karne se tumhara saara data (account, token, projects, analyses) delete ho jata hai. Tareeka: <a href="/data-deletion">Data Deletion page</a>.</li>
        <li>Instagram ki settings me jaakar bhi is app ki permission kabhi bhi hata sakte ho (Settings → Website permissions → Apps and websites).</li>
      </ul>

      <h2>Security</h2>
      <p>Password scrypt hash me, session httpOnly cookie me, Instagram token encrypted, aur email login par mandatory two-step verification hai.</p>

      <h2>Contact</h2>
      <p>Privacy se juda sawaal: <a href="mailto:prasukjain2006@gmail.com">prasukjain2006@gmail.com</a></p>
    </main>
  );
}

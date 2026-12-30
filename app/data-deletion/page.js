export const metadata = { title: "Data Deletion — CutKaro AI Video Editor" };

export default function DataDeletion() {
  return (
    <main className="legal">
      <a className="back" href="/">← CutKaro home</a>
      <h1>Data Deletion</h1>
      <p className="muted">Apna data delete karne ke tareeke — turant, app ke andar se.</p>

      <h2>1. Sirf Instagram disconnect karna</h2>
      <p>App me login karke <b>Analyzer tab → Instagram section → Disconnect</b> dabao. Saved Instagram access token turant delete ho jayega aur app tumhara profile data padhna band kar degi. Instagram ki taraf se bhi permission hatane ke liye: Instagram → Settings → Website permissions → Apps and websites → is app ko remove karo.</p>

      <h2>2. Poora account aur saara data delete karna</h2>
      <ol>
        <li>App me login karo.</li>
        <li><b>Account tab → Account delete karo</b> kholo.</li>
        <li>Pakka karne ke liye <b>DELETE</b> likho; email account hai to password aur authenticator code bhi lagega.</li>
        <li>Delete dabate hi ye sab hamesha ke liye delete ho jata hai: tumhara account, email/password hash, two-step secret, recovery codes, saved Instagram token aur profile snapshot, saare saved projects aur profile analyses.</li>
      </ol>
      <p>Video files kabhi server par thi hi nahi — wo tumhare device par hain, wahan se tum khud delete kar sakte ho.</p>

      <h2>3. Login nahi ho pa raha?</h2>
      <p><a href="mailto:prasukjain2006@gmail.com">prasukjain2006@gmail.com</a> par apne registered email ya Instagram username se mail karo, subject me "Data deletion" likho. Pehchan pakki karke hum data delete kar denge aur mail par confirm karenge.</p>
    </main>
  );
}

"use client";
import { useEffect, useRef, useState, useCallback } from "react";

const NICHES = ["Comedy / Entertainment", "Fitness / Gym", "Tech / AI", "Study / Education",
  "Food / Cooking", "Travel", "Fashion / Style", "Business / Finance", "Motivation",
  "Gaming", "Music / Dance", "Vlog / Lifestyle", "Other"];

const IG_MESSAGES = {
  "setup-pending": ["Instagram login abhi setup pending hai — server par Instagram credentials set nahi hain. Fake login nahi hoga.", "warn"],
  denied: ["Tumne Instagram permission mana kar di. Koi baat nahi — email se login kar sakte ho, ya dobara try karo.", "warn"],
  "bad-state": ["Login request purani ya galat thi (security check). Dobara Instagram login try karo.", "err"],
  "already-linked": ["Ye Instagram account pehle se kisi aur account se linked hai. Pehle wahan se disconnect karo.", "err"],
  "login-first": ["Link karne ke liye pehle apne account me login raho, phir Instagram connect karo.", "err"],
  "too-many": ["Bahut zyada try ho gaya. Thodi der baad dobara try karo.", "err"],
  "no-ig-account": ["Login to ho gaya, par is Meta account se koi Instagram Creator/Business account juda nahi mila. Instagram ko professional (Creator/Business) account banao aur Meta login me use select karo, phir dobara try karo.", "err"],
  error: ["Instagram login me gadbad ho gayi. Dobara try karo; agar baar-baar ho to setup check karna padega.", "err"],
  linked: ["Instagram connect ho gaya ✅ Ab Analyzer me real profile analysis chal sakta hai.", "ok"],
  "logged-in": ["Instagram se login ho gaya ✅", "ok"],
  created: ["Instagram se naya account ban gaya ✅ Ye email account se alag hai — link karna ho to email se login karke Analyzer se connect karo.", "ok"],
};

async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Kuch gadbad ho gayi.");
  return data;
}
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export default function Home() {
  const [user, setUser] = useState(null);
  const [ig, setIg] = useState(null);
  const [setup, setSetup] = useState({ db: true, gemini: true, instagram: false });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("editor");
  const [toast, setToast] = useState(null);
  const [niche, setNiche] = useState("Vlog / Lifestyle");

  const say = useCallback((msg, kind = "ok") => {
    setToast({ msg, kind });
    setTimeout(() => setToast(null), 6000);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const d = await api("/api/auth/me");
      setUser(d.user); setIg(d.instagram || null);
      if (d.setup) setSetup(d.setup);
    } catch { /* landing dikhegi */ }
    setLoading(false);
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("ig");
    if (q && IG_MESSAGES[q]) {
      say(IG_MESSAGES[q][0], IG_MESSAGES[q][1]);
      window.history.replaceState({}, "", "/");
      if (q === "linked") setTab("analyzer");
    }
    refreshMe();
  }, [refreshMe, say]);

  if (loading) return <div className="splash">CutKaro<span>…</span></div>;

  return (
    <div className="shell">
      <header className="topbar">
        <a className="logo" href="/"><span className="logo-mark">✂</span>CutKaro</a>
        <nav className="topnav">
          <a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/data-deletion">Data deletion</a>
          {user && (
            <button className="ghost" onClick={async () => {
              await api("/api/auth/logout", { method: "POST", body: {} }).catch(() => {});
              setUser(null); setIg(null); say("Logout ho gaya.");
            }}>Logout</button>
          )}
        </nav>
      </header>

      {toast && <div className={`toast ${toast.kind}`}>{toast.msg}</div>}

      {!user ? (
        <Landing setup={setup} say={say} onLogin={refreshMe} />
      ) : (
        <main className="app">
          <div className="whoami">
            <div>
              <b>{user.name || (ig ? "@" + ig.username : user.email)}</b>
              <span>{ig ? `Instagram connected · @${ig.username}` : user.email || "Instagram account"}</span>
            </div>
            <label className="niche-pick">Niche
              <select value={niche} onChange={(e) => setNiche(e.target.value)}>
                {NICHES.map((n) => <option key={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <div className="tabs" role="tablist">
            {[["editor", "🎬 Editor"], ["analyzer", "📊 Analyzer"], ["thumbnail", "🖼 Thumbnail"],
              ["ideas", "💡 Ideas"], ["projects", "🗂 Projects"], ["account", "⚙ Account"]].map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k}
                className={tab === k ? "tab active" : "tab"} onClick={() => setTab(k)}>{label}</button>
            ))}
          </div>
          {tab === "editor" && <Editor niche={niche} say={say} />}
          {tab === "analyzer" && <Analyzer ig={ig} setup={setup} say={say} setNiche={setNiche} refreshMe={refreshMe} />}
          {tab === "thumbnail" && <Thumbnail niche={niche} say={say} />}
          {tab === "ideas" && <Ideas niche={niche} say={say} />}
          {tab === "projects" && <Projects say={say} />}
          {tab === "account" && <Account user={user} ig={ig} say={say} refreshMe={refreshMe}
            onDeleted={() => { setUser(null); setIg(null); }} />}
        </main>
      )}
      <footer className="footer">
        CutKaro by Prasuk Builds · Video files tumhare device par rehti hain ·
        <a href="/privacy"> Privacy</a> · <a href="/terms">Terms</a> · <a href="/data-deletion">Data deletion</a>
      </footer>
    </div>
  );
}

function InstagramButton({ setup, label }) {
  if (!setup.instagram) {
    return (
      <div className="ig-pending">
        <button className="ig-btn" disabled>◎ Instagram se login — setup pending</button>
        <small>Server par Instagram credentials set hote hi ye button asal login karega. Abhi fake login nahi dikhayenge.</small>
      </div>
    );
  }
  return <a className="ig-btn" href="/api/auth/instagram/start">◎ {label || "Instagram se login karo"}</a>;
}

function Landing({ setup, say, onLogin }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [setupStep, setSetupStep] = useState(null); // {setupToken, qr, recoveryCodes}
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBusy(true);
    try {
      if (mode === "signup") {
        const d = await api("/api/auth/signup", { method: "POST", body: form });
        setSetupStep(d);
      } else {
        const d = await api("/api/auth/login", { method: "POST", body: { email: form.email, password: form.password } });
        setSetupStep(d);
      }
    } catch (err) { say(err.message, "err"); }
    setBusy(false);
  }
  async function verify(e) {
    e.preventDefault(); setBusy(true);
    try {
      await api("/api/auth/verify", { method: "POST", body: { setupToken: setupStep.setupToken, code } });
      say("Login ho gaya ✅"); onLogin();
    } catch (err) { say(err.message, "err"); }
    setBusy(false);
  }

  return (
    <main className="landing">
      <section className="hero">
        <p className="kicker">AI VIDEO EDITOR · PRASUK BUILDS</p>
        <h1>Raw video daalo.<br /><em>CutKaro</em> sirf kaam ka rakhega.</h1>
        <p className="lede">AI important hisse chunta hai, captions lagata hai, hook score deta hai —
          aur Instagram connect karo to tumhare asal profile ko dekhkar niche aur agle video ke ideas bhi.</p>
        <ul className="hero-points">
          <li>🎬 AI keep/cut + timed captions + manual editing</li>
          <li>📊 Real Instagram profile analysis (sirf padhta hai, post nahi karta)</li>
          <li>🖼 Thumbnail maker · 💡 niche ke hisaab se ideas</li>
          <li>🔒 Video files device par hi — server par upload nahi</li>
        </ul>
        <div className="filmstrip" aria-hidden="true"><span>▶ 0:03 hook</span><span>✂ cut</span><span>💬 caption</span><span>⬆ export</span></div>
      </section>

      <section className="auth-card">
        {!setup.db && <div className="notice warn">Server setup adhoora hai (database connect nahi hai). Thodi der baad try karo.</div>}
        {!setupStep ? (
          <>
            <InstagramButton setup={setup} />
            <div className="or"><span>ya email se</span></div>
            <div className="seg">
              <button className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Login</button>
              <button className={mode === "signup" ? "on" : ""} onClick={() => setMode("signup")}>Naya account</button>
            </div>
            <form onSubmit={submit}>
              {mode === "signup" && (
                <label>Naam<input value={form.name} maxLength={80}
                  onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Tumhara naam" /></label>
              )}
              <label>Email<input type="email" required value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></label>
              <label>Password<input type="password" required minLength={mode === "signup" ? 10 : 1} maxLength={128}
                value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={mode === "signup" ? "Kam se kam 10 character" : "Password"} /></label>
              <button className="primary" disabled={busy || !setup.db}>
                {busy ? "Ruko…" : mode === "signup" ? "Account banao" : "Login karo"}
              </button>
            </form>
            <small className="muted">Email login par authenticator two-step verification mandatory hai — account surakshit rahega.</small>
          </>
        ) : (
          <form onSubmit={verify}>
            <h2>Two-step verification</h2>
            {setupStep.qr && (
              <>
                <p>Authenticator app (Google Authenticator / Authy) se ye QR scan karo:</p>
                <img className="qr" src={setupStep.qr} alt="Two-step setup QR code" width={220} height={220} />
                {setupStep.recoveryCodes && (
                  <div className="recovery">
                    <b>Recovery codes — abhi save kar lo, dobara nahi dikhenge:</b>
                    <pre>{setupStep.recoveryCodes.join("\n")}</pre>
                  </div>
                )}
              </>
            )}
            <label>6-digit code (ya recovery code)
              <input required value={code} maxLength={40} inputMode="numeric" autoComplete="one-time-code"
                onChange={(e) => setCode(e.target.value)} placeholder="123456" /></label>
            <button className="primary" disabled={busy}>{busy ? "Check ho raha hai…" : "Verify karke andar jao"}</button>
          </form>
        )}
      </section>
    </main>
  );
}

/* ---------------- Editor ---------------- */
const FILTERS = { none: "Normal", vivid: "Vivid", warm: "Warm", mono: "B&W", cool: "Cool" };
function filterCss(name, bright, contrast) {
  const base = { none: "", vivid: "saturate(1.5)", warm: "sepia(.35) saturate(1.2)",
    mono: "grayscale(1)", cool: "hue-rotate(15deg) saturate(1.1)" }[name] || "";
  return `${base} brightness(${bright}) contrast(${contrast})`.trim();
}

function Editor({ niche, say }) {
  const [clips, setClips] = useState([]); // {id,name,url,duration}
  const [active, setActive] = useState(0);
  const [segments, setSegments] = useState([]);
  const [scores, setScores] = useState(null);
  const [title, setTitle] = useState("");
  const [hashtags, setHashtags] = useState([]);
  const [aspect, setAspect] = useState("9:16");
  const [filter, setFilter] = useState("none");
  const [bright, setBright] = useState(1);
  const [contrast, setContrast] = useState(1);
  const [capSize, setCapSize] = useState(28);
  const [capColor, setCapColor] = useState("#ffffff");
  const [overlay, setOverlay] = useState("");
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [nowCap, setNowCap] = useState("");
  const videoRef = useRef(null);
  const clip = clips[active];

  function addFiles(files) {
    const vids = [...files].filter((f) => f.type.startsWith("video/")).slice(0, 6);
    if (!vids.length) return say("Video file select karo.", "err");
    vids.forEach((f) => {
      const url = URL.createObjectURL(f);
      const v = document.createElement("video");
      v.preload = "metadata"; v.src = url;
      v.onloadedmetadata = () => setClips((c) => [...c,
        { id: Math.random().toString(36).slice(2), name: f.name, url, duration: v.duration || 0 }]);
    });
    setSegments([]); setScores(null);
  }

  async function extractFrames(c) {
    const v = document.createElement("video");
    v.src = c.url; v.muted = true; v.playsInline = true;
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = rej; });
    const n = Math.min(12, Math.max(4, Math.round(c.duration / 4)));
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 480 / (v.videoWidth || 480));
    canvas.width = Math.round((v.videoWidth || 480) * scale);
    canvas.height = Math.round((v.videoHeight || 270) * scale);
    const ctx = canvas.getContext("2d");
    const frames = [];
    for (let i = 0; i < n; i++) {
      const t = (c.duration * (i + 0.5)) / n;
      v.currentTime = t;
      await new Promise((res) => { v.onseeked = res; setTimeout(res, 1500); });
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      frames.push({ t: Number(t.toFixed(2)), img: canvas.toDataURL("image/jpeg", 0.6) });
    }
    return frames;
  }

  async function aiPlan() {
    if (!clip) return say("Pehle video upload karo.", "err");
    setBusy("AI frames dekh raha hai…");
    try {
      const frames = await extractFrames(clip);
      const d = await api("/api/ai", { method: "POST",
        body: { task: "edit-plan", niche, duration: clip.duration, frames } });
      setSegments(d.segments.map((s, i) => ({ ...s, id: i, speed: 1 })));
      setScores({ hook: d.hookScore, pacing: d.pacingScore });
      setTitle(d.title); setHashtags(d.hashtags);
      say("AI edit plan ready — keep/cut khud bhi badal sakte ho.");
    } catch (e) { say(e.message, "err"); }
    setBusy("");
  }

  function upd(id, patch) { setSegments((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x))); }
  function move(id, dir) {
    setSegments((s) => {
      const i = s.findIndex((x) => x.id === id);
      const j = i + dir;
      if (j < 0 || j >= s.length) return s;
      const copy = [...s]; [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  }
  const kept = segments.filter((s) => s.keep);
  const outDur = kept.reduce((a, s) => a + (s.end - s.start) / (s.speed || 1), 0);

  function onTimeUpdate() {
    const v = videoRef.current; if (!v) return;
    const seg = segments.find((s) => v.currentTime >= s.start && v.currentTime < s.end);
    setNowCap(seg?.keep ? seg.caption : "");
  }

  async function exportWebM() {
    if (!clip || !kept.length) return say("Export ke liye kam se kam ek keep segment chahiye.", "err");
    if (typeof MediaRecorder === "undefined") return say("Is browser me export support nahi hai. Chrome try karo.", "err");
    setBusy("Export ho raha hai — video real-time me record hogi, tab band mat karo…");
    setProgress(0);
    try {
      const [aw, ah] = aspect === "9:16" ? [720, 1280] : aspect === "1:1" ? [960, 960] : [1280, 720];
      const canvas = document.createElement("canvas");
      canvas.width = aw; canvas.height = ah;
      const ctx = canvas.getContext("2d");
      const v = document.createElement("video");
      v.src = clip.url; v.playsInline = true; v.crossOrigin = "anonymous";
      await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = rej; });

      const stream = canvas.captureStream(30);
      try {
        const vs = v.captureStream ? v.captureStream() : v.mozCaptureStream?.();
        vs?.getAudioTracks().forEach((t) => stream.addTrack(t));
      } catch { /* audio na mile to sirf video */ }
      const mime = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
        .find((m) => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
      const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise((res) => { rec.onstop = res; });
      rec.start(250);

      let elapsed = 0;
      for (const seg of kept) {
        v.currentTime = seg.start;
        v.playbackRate = seg.speed || 1;
        await new Promise((res) => { v.onseeked = res; setTimeout(res, 1200); });
        await v.play().catch(() => {});
        await new Promise((res) => {
          const draw = () => {
            if (v.currentTime >= seg.end || v.ended) return res();
            // cover-fit draw
            const vr = v.videoWidth / v.videoHeight, cr = aw / ah;
            let dw, dh;
            if (vr > cr) { dh = ah; dw = ah * vr; } else { dw = aw; dh = aw / vr; }
            ctx.filter = filterCss(filter, bright, contrast);
            ctx.fillStyle = "#000"; ctx.fillRect(0, 0, aw, ah);
            ctx.drawImage(v, (aw - dw) / 2, (ah - dh) / 2, dw, dh);
            ctx.filter = "none";
            if (overlay) {
              ctx.font = `800 ${Math.round(aw * 0.055)}px system-ui, sans-serif`;
              ctx.textAlign = "center";
              ctx.lineWidth = 8; ctx.strokeStyle = "rgba(0,0,0,.75)";
              ctx.strokeText(overlay, aw / 2, ah * 0.1);
              ctx.fillStyle = "#fff"; ctx.fillText(overlay, aw / 2, ah * 0.1);
            }
            if (seg.caption) {
              const fs = Math.round((capSize / 28) * aw * 0.045);
              ctx.font = `700 ${fs}px system-ui, sans-serif`;
              ctx.textAlign = "center";
              const words = seg.caption.split(" ");
              const lines = []; let line = "";
              for (const w of words) {
                if (ctx.measureText(line + " " + w).width > aw * 0.86 && line) { lines.push(line); line = w; }
                else line = line ? line + " " + w : w;
              }
              if (line) lines.push(line);
              lines.forEach((ln, i) => {
                const y = ah * 0.9 - (lines.length - 1 - i) * fs * 1.25;
                ctx.lineWidth = 7; ctx.strokeStyle = "rgba(0,0,0,.8)";
                ctx.strokeText(ln, aw / 2, y);
                ctx.fillStyle = capColor; ctx.fillText(ln, aw / 2, y);
              });
            }
            setProgress(Math.min(100, Math.round(((elapsed + (v.currentTime - seg.start) / (seg.speed || 1)) / outDur) * 100)));
            requestAnimationFrame(draw);
          };
          draw();
        });
        v.pause();
        elapsed += (seg.end - seg.start) / (seg.speed || 1);
      }
      rec.stop(); await done;
      const blob = new Blob(chunks, { type: "video/webm" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${(title || "cutkaro-video").replace(/[^\w-]+/g, "-")}.webm`;
      a.click();
      say("Export ho gaya ✅ WebM file download ho gayi.");
    } catch (e) { say("Export fail: " + e.message, "err"); }
    setBusy(""); setProgress(0);
  }

  async function saveProject() {
    if (!clip) return say("Pehle video upload karo.", "err");
    try {
      await api("/api/projects", { method: "POST", body: {
        title: title || clip.name, niche,
        data: { fileName: clip.name, duration: clip.duration, segments, scores, title, hashtags,
          aspect, filter, bright, contrast, capSize, capColor, overlay },
      }});
      say("Project save ho gaya 🗂 Projects tab me milega. Video file device par hi hai.");
    } catch (e) { say(e.message, "err"); }
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Editor</h2>
        <span className="muted">Video device par rehti hai; AI sirf chhote frames dekhta hai.</span>
      </div>
      <label className="drop">
        <input type="file" accept="video/*" multiple hidden onChange={(e) => addFiles(e.target.files)} />
        <b>＋ Videos upload karo</b><span>Ek ya zyada — phir AI keep/cut plan banayega</span>
      </label>
      {clips.length > 0 && (
        <div className="chips">
          {clips.map((c, i) => (
            <button key={c.id} className={i === active ? "chip on" : "chip"}
              onClick={() => { setActive(i); setSegments([]); setScores(null); }}>
              {c.name.slice(0, 28)} · {fmt(c.duration)}
            </button>
          ))}
        </div>
      )}
      {clip && (
        <div className="editor-grid">
          <div>
            <div className={`preview a-${aspect.replace(":", "-")}`}>
              <video ref={videoRef} src={clip.url} controls playsInline onTimeUpdate={onTimeUpdate}
                style={{ filter: filterCss(filter, bright, contrast) }} />
              {overlay && <div className="overlay-title">{overlay}</div>}
              {nowCap && <div className="caption-live" style={{ fontSize: capSize, color: capColor }}>{nowCap}</div>}
            </div>
            <div className="row wrap">
              <button className="primary" disabled={!!busy} onClick={aiPlan}>✨ AI keep/cut + captions</button>
              <button disabled={!!busy || !kept.length} onClick={exportWebM}>⬆ WebM export ({fmt(outDur)})</button>
              <button disabled={!!busy} onClick={saveProject}>🗂 Project save</button>
            </div>
            {busy && <p className="busy">{busy}{progress > 0 ? ` ${progress}%` : ""}</p>}
            {scores && (
              <div className="scores">
                <div>Hook score<b>{scores.hook}/100</b></div>
                <div>Pacing score<b>{scores.pacing}/100</b></div>
                <div>Output lambai<b>{fmt(outDur)}</b></div>
              </div>
            )}
            {title && <p className="suggest-title">📌 {title}<br /><span>{hashtags.join(" ")}</span></p>}
          </div>
          <div>
            <div className="controls">
              <label>Size<select value={aspect} onChange={(e) => setAspect(e.target.value)}>
                <option>9:16</option><option>1:1</option><option>16:9</option></select></label>
              <label>Filter<select value={filter} onChange={(e) => setFilter(e.target.value)}>
                {Object.entries(FILTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Brightness<input type="range" min="0.5" max="1.6" step="0.05" value={bright}
                onChange={(e) => setBright(Number(e.target.value))} /></label>
              <label>Contrast<input type="range" min="0.5" max="1.6" step="0.05" value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))} /></label>
              <label>Caption size<input type="range" min="16" max="44" value={capSize}
                onChange={(e) => setCapSize(Number(e.target.value))} /></label>
              <label>Caption rang<input type="color" value={capColor}
                onChange={(e) => setCapColor(e.target.value)} /></label>
              <label className="wide">Upar title overlay<input value={overlay} maxLength={60}
                onChange={(e) => setOverlay(e.target.value)} placeholder="Jaise: Day 1 🔥" /></label>
            </div>
            <h3>Segments {segments.length ? `(${kept.length}/${segments.length} keep)` : ""}</h3>
            {!segments.length && <p className="muted">AI plan chalao, phir har segment ko khud trim/keep/cut/speed kar sakte ho.</p>}
            <div className="segments">
              {segments.map((s) => (
                <div key={s.id} className={s.keep ? "segment keep" : "segment cut"}>
                  <div className="seg-top">
                    <button className="keepbtn" onClick={() => upd(s.id, { keep: !s.keep })}>
                      {s.keep ? "✅ KEEP" : "✂ CUT"}</button>
                    <span>{fmt(s.start)} → {fmt(s.end)}</span>
                    <span className="spacer" />
                    <button className="mini" onClick={() => move(s.id, -1)}>↑</button>
                    <button className="mini" onClick={() => move(s.id, 1)}>↓</button>
                    <button className="mini" onClick={() => {
                      const v = videoRef.current;
                      if (v) { v.currentTime = s.start; v.play(); }
                    }}>▶</button>
                  </div>
                  <input className="cap-input" value={s.caption} maxLength={120} placeholder="Caption"
                    onChange={(e) => upd(s.id, { caption: e.target.value })} />
                  <div className="seg-controls">
                    <label>Start<input type="number" step="0.1" min="0" max={clip.duration} value={s.start}
                      onChange={(e) => upd(s.id, { start: Math.max(0, Number(e.target.value) || 0) })} /></label>
                    <label>End<input type="number" step="0.1" min="0" max={clip.duration} value={s.end}
                      onChange={(e) => upd(s.id, { end: Math.min(clip.duration, Number(e.target.value) || 0) })} /></label>
                    <label>Speed<select value={s.speed || 1}
                      onChange={(e) => upd(s.id, { speed: Number(e.target.value) })}>
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((x) => <option key={x} value={x}>{x}x</option>)}
                    </select></label>
                  </div>
                  {s.reason && <small className="muted">{s.reason}</small>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------- Analyzer ---------------- */
function Analyzer({ ig, setup, say, setNiche, refreshMe }) {
  const [busy, setBusy] = useState(false);
  const [real, setReal] = useState(null);
  const [bio, setBio] = useState({ handle: "", bio: "" });
  const [bioResult, setBioResult] = useState(null);

  async function runReal() {
    setBusy(true);
    try {
      const d = await api("/api/analyzer/real", { method: "POST", body: {} });
      setReal(d.result);
      if (d.result.analysis.niche) setNiche(d.result.analysis.niche);
      say("Real analysis ho gaya — niche auto-select kar diya.");
      refreshMe();
    } catch (e) { say(e.message, "err"); }
    setBusy(false);
  }
  async function runBio(e) {
    e.preventDefault(); setBusy(true);
    try {
      const d = await api("/api/analyzer/bio", { method: "POST", body: bio });
      setBioResult(d.result);
    } catch (err) { say(err.message, "err"); }
    setBusy(false);
  }
  async function disconnect() {
    if (!confirm("Instagram disconnect karne se saved token delete ho jayega. Pakka?")) return;
    try {
      await api("/api/auth/instagram/disconnect", { method: "POST", body: {} });
      setReal(null); say("Instagram disconnect ho gaya, token delete."); refreshMe();
    } catch (e) { say(e.message, "err"); }
  }

  return (
    <section className="panel">
      <div className="panel-head"><h2>Profile Analyzer</h2></div>
      <div className="card ig-card">
        <h3>◎ Real Instagram analysis</h3>
        {ig ? (
          <>
            <div className="ig-profile">
              {ig.profilePictureUrl && <img src={ig.profilePictureUrl} alt="" width={54} height={54} />}
              <div>
                <b>@{ig.username}</b> {ig.name && <span>· {ig.name}</span>}
                <div className="muted">
                  {ig.accountType || "Professional"} account
                  {ig.followersCount != null && ` · ${ig.followersCount} followers`}
                  {ig.mediaCount != null && ` · ${ig.mediaCount} posts`}
                </div>
              </div>
            </div>
            <p className="muted">Analysis tumhare asal profile, recent 25 posts/reels aur available insights par hoga.
              Sirf padhne ki permission hai — app kuch post/comment/message nahi karti.</p>
            <div className="row">
              <button className="primary" disabled={busy} onClick={runReal}>
                {busy ? "Profile padh raha hai…" : "📊 Real analysis chalao"}</button>
              <button className="danger-ghost" disabled={busy} onClick={disconnect}>Disconnect</button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">Instagram connect karo to asal profile dekhkar niche auto-select hoga aur
              data par based suggestions milengi. Sirf Creator/Business (professional) account chalega.</p>
            <InstagramButton setup={setup} label="Instagram connect karo" />
          </>
        )}
        {real && (
          <div className="result">
            <p className="badge ok">REAL DATA · {new Date(real.fetchedAt).toLocaleString("en-IN")}</p>
            <h4>Niche: {real.analysis.niche} <small>({real.analysis.confidence} confidence)</small></h4>
            <p>{real.analysis.summary}</p>
            <div className="evidence">
              <div><b>Content mix</b>{Object.entries(real.evidence.contentMix)
                .map(([k, v]) => <span key={k}>{k}: {v}</span>)}</div>
              <div><b>Posts analysed</b><span>{real.evidence.postsAnalysed}
                {real.evidence.spanDays ? ` · ${real.evidence.spanDays} din me` : ""}</span></div>
              <div><b>Insights</b><span>{real.insights.available
                ? `${real.insights.okMedia}/${real.insights.checkedMedia} posts ke mile`
                : `nahi mile — ${real.insights.error || "wajah nahi mili"}`}</span></div>
            </div>
            {real.evidence.topPosts.length > 0 && (
              <>
                <h5>Top posts (likes+comments)</h5>
                <ul>{real.evidence.topPosts.map((p, i) => (
                  <li key={i}>{p.caption || "(caption nahi)"} — ❤ {p.likes ?? "?"} · 💬 {p.comments ?? "?"}
                    {p.permalink && <> · <a href={p.permalink} target="_blank" rel="noreferrer">kholo</a></>}</li>
                ))}</ul>
              </>
            )}
            {real.analysis.strengths.length > 0 && <><h5>Taakat</h5>
              <ul>{real.analysis.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
            {real.analysis.gaps.length > 0 && <><h5>Kami</h5>
              <ul>{real.analysis.gaps.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
            <h5>Agle video ideas</h5>
            <ol>{real.analysis.suggestions.map((s, i) => <li key={i}>{s}</li>)}</ol>
            {real.analysis.bestPostingHint && <p className="muted">⏰ {real.analysis.bestPostingHint}</p>}
          </div>
        )}
      </div>

      <div className="card">
        <h3>✍ Bio-only analysis <span className="badge warn">ASAL PROFILE NAHI DEKHTA</span></h3>
        <p className="muted">Ye sirf tumhare likhe handle+bio par andaza hai — posts, followers ya views nahi dekhta.</p>
        <form onSubmit={runBio} className="bio-form">
          <label>Handle<input required value={bio.handle} maxLength={60} placeholder="@username"
            onChange={(e) => setBio({ ...bio, handle: e.target.value })} /></label>
          <label>Bio<textarea required value={bio.bio} maxLength={500} rows={3}
            placeholder="Apna Instagram bio yahan paste karo"
            onChange={(e) => setBio({ ...bio, bio: e.target.value })} /></label>
          <button disabled={busy}>{busy ? "Ruko…" : "Bio se andaza lagao"}</button>
        </form>
        {bioResult && (
          <div className="result">
            <p className="badge warn">BIO-ONLY · {bioResult.analysis.confidence} confidence</p>
            <h4>Niche andaza: {bioResult.analysis.niche}</h4>
            <p>{bioResult.analysis.summary}</p>
            <ol>{bioResult.analysis.suggestions.map((s, i) => <li key={i}>{s}</li>)}</ol>
            {bioResult.analysis.bioTips.length > 0 && <><h5>Bio tips</h5>
              <ul>{bioResult.analysis.bioTips.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- Thumbnail ---------------- */
const THUMB_SIZES = { "16:9": [1280, 720], "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350] };
const THUMB_TEMPLATES = [
  { name: "Bold Lime", bg: "#101014", accent: "#c8f169", text: "#ffffff" },
  { name: "Coral Punch", bg: "#1a0f0c", accent: "#ff5c39", text: "#ffffff" },
  { name: "Paper", bg: "#f4efe4", accent: "#ff5c39", text: "#16161c" },
  { name: "Violet Night", bg: "#17102b", accent: "#b79cff", text: "#ffffff" },
  { name: "Mono", bg: "#000000", accent: "#ffffff", text: "#ffffff" },
];

function Thumbnail({ niche, say }) {
  const canvasRef = useRef(null);
  const [img, setImg] = useState(null);
  const [size, setSize] = useState("16:9");
  const [tpl, setTpl] = useState(0);
  const [headline, setHeadline] = useState("YE GALTI MAT KARO");
  const [sub, setSub] = useState("Beginners ke liye seedhi baat");
  const [badge, setBadge] = useState("NEW");
  const [zoom, setZoom] = useState(1);
  const [darken, setDarken] = useState(0.35);
  const [posY, setPosY] = useState(0.5);
  const [topic, setTopic] = useState("");
  const [headlines, setHeadlines] = useState([]);
  const [busy, setBusy] = useState(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current; if (!canvas) return;
    const [w, h] = THUMB_SIZES[size];
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    const t = THUMB_TEMPLATES[tpl];
    ctx.fillStyle = t.bg; ctx.fillRect(0, 0, w, h);
    if (img) {
      const scale = Math.max(w / img.width, h / img.height) * zoom;
      const dw = img.width * scale, dh = img.height * scale;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) * posY, dw, dh);
      ctx.fillStyle = `rgba(0,0,0,${darken})`; ctx.fillRect(0, 0, w, h);
    }
    // accent bar
    ctx.fillStyle = t.accent; ctx.fillRect(0, h - Math.round(h * 0.035), w, Math.round(h * 0.035));
    const pad = w * 0.06;
    if (badge) {
      ctx.font = `800 ${Math.round(w * 0.038)}px system-ui, sans-serif`;
      const bw = ctx.measureText(badge).width + pad;
      ctx.fillStyle = t.accent;
      ctx.beginPath(); ctx.roundRect(pad, pad * 0.8, bw, w * 0.07, 14); ctx.fill();
      ctx.fillStyle = "#101014"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(badge, pad * 1.5, pad * 0.8 + w * 0.036);
    }
    // headline wrap
    const fs = Math.round(w * 0.105);
    ctx.font = `900 ${fs}px system-ui, sans-serif`;
    const words = headline.toUpperCase().split(" ");
    const lines = []; let line = "";
    for (const word of words) {
      if (ctx.measureText(line + " " + word).width > w - pad * 2 && line) { lines.push(line); line = word; }
      else line = line ? line + " " + word : word;
    }
    if (line) lines.push(line);
    ctx.textBaseline = "alphabetic";
    lines.forEach((ln, i) => {
      const y = h * 0.78 - (lines.length - 1 - i) * fs * 1.08;
      ctx.lineWidth = Math.round(fs * 0.14); ctx.strokeStyle = "rgba(0,0,0,.55)";
      ctx.strokeText(ln, pad, y);
      ctx.fillStyle = i === lines.length - 1 ? t.accent : t.text;
      ctx.fillText(ln, pad, y);
    });
    if (sub) {
      ctx.font = `600 ${Math.round(w * 0.04)}px system-ui, sans-serif`;
      ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,.55)";
      ctx.strokeText(sub, pad, h * 0.78 + w * 0.065);
      ctx.fillStyle = t.text; ctx.fillText(sub, pad, h * 0.78 + w * 0.065);
    }
  }, [img, size, tpl, headline, sub, badge, zoom, darken, posY]);

  useEffect(() => { draw(); }, [draw]);

  function loadImage(file) {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => setImg(image);
    image.src = url;
  }
  function frameFromVideo(file) {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.src = url; v.muted = true;
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, v.duration / 2); };
    v.onseeked = () => {
      const c = document.createElement("canvas");
      c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext("2d").drawImage(v, 0, 0);
      const image = new Image();
      image.onload = () => setImg(image);
      image.src = c.toDataURL("image/jpeg", 0.9);
    };
  }
  async function aiHeadlines() {
    if (!topic.trim()) return say("Topic likho pehle.", "err");
    setBusy(true);
    try {
      const d = await api("/api/ai", { method: "POST", body: { task: "headlines", niche, topic } });
      setHeadlines(d.headlines);
    } catch (e) { say(e.message, "err"); }
    setBusy(false);
  }
  function download(type) {
    const a = document.createElement("a");
    a.href = canvasRef.current.toDataURL(type === "png" ? "image/png" : "image/jpeg", 0.92);
    a.download = `thumbnail-${size.replace(":", "x")}.${type === "png" ? "png" : "jpg"}`;
    a.click();
    say("Thumbnail download ho gaya 🖼");
  }

  return (
    <section className="panel">
      <div className="panel-head"><h2>Thumbnail Maker</h2>
        <span className="muted">Photo ya video frame par bada headline — download device par hi banta hai.</span></div>
      <div className="thumb-grid">
        <div>
          <canvas ref={canvasRef} className="thumb-canvas" />
          <div className="row">
            <button className="primary" onClick={() => download("png")}>⬇ PNG</button>
            <button onClick={() => download("jpg")}>⬇ JPG</button>
          </div>
        </div>
        <div className="controls col">
          <div className="row wrap">
            <label className="file-btn">📷 Photo<input type="file" accept="image/*" hidden
              onChange={(e) => e.target.files[0] && loadImage(e.target.files[0])} /></label>
            <label className="file-btn">🎞 Video frame<input type="file" accept="video/*" hidden
              onChange={(e) => e.target.files[0] && frameFromVideo(e.target.files[0])} /></label>
          </div>
          <label>Size<select value={size} onChange={(e) => setSize(e.target.value)}>
            {Object.keys(THUMB_SIZES).map((s) => <option key={s}>{s}</option>)}</select></label>
          <label>Template<select value={tpl} onChange={(e) => setTpl(Number(e.target.value))}>
            {THUMB_TEMPLATES.map((t, i) => <option key={t.name} value={i}>{t.name}</option>)}</select></label>
          <label>Headline<input value={headline} maxLength={60}
            onChange={(e) => setHeadline(e.target.value)} /></label>
          <label>Subtext<input value={sub} maxLength={80}
            onChange={(e) => setSub(e.target.value)} /></label>
          <label>Badge<input value={badge} maxLength={16}
            onChange={(e) => setBadge(e.target.value)} /></label>
          <label>Zoom<input type="range" min="1" max="2.5" step="0.05" value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))} /></label>
          <label>Darken<input type="range" min="0" max="0.8" step="0.05" value={darken}
            onChange={(e) => setDarken(Number(e.target.value))} /></label>
          <label>Photo upar-neeche<input type="range" min="0" max="1" step="0.05" value={posY}
            onChange={(e) => setPosY(Number(e.target.value))} /></label>
          <div className="ai-head">
            <label>AI headline ke liye topic<input value={topic} maxLength={200}
              placeholder="Jaise: gym beginner galtiyaan" onChange={(e) => setTopic(e.target.value)} /></label>
            <button disabled={busy} onClick={aiHeadlines}>{busy ? "Soch raha hai…" : "✨ AI headlines"}</button>
            <div className="chips">
              {headlines.map((h) => (
                <button key={h} className="chip" onClick={() => setHeadline(h)}>{h}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Ideas / Projects / Account ---------------- */
function Ideas({ niche, say }) {
  const [ideas, setIdeas] = useState([]);
  const [busy, setBusy] = useState(false);
  async function gen() {
    setBusy(true);
    try {
      const d = await api("/api/ai", { method: "POST", body: { task: "ideas", niche } });
      setIdeas(d.ideas);
    } catch (e) { say(e.message, "err"); }
    setBusy(false);
  }
  return (
    <section className="panel">
      <div className="panel-head"><h2>Ideas — {niche}</h2>
        <button className="primary" disabled={busy} onClick={gen}>
          {busy ? "Soch raha hai…" : ideas.length ? "↻ Naye 5 ideas" : "✨ 5 ready-to-shoot ideas"}</button></div>
      {!ideas.length && <p className="muted">Upar niche chuno (ya Analyzer se auto-select karwao), phir ideas banao — har idea ke saath hook aur shot list milegi.</p>}
      <div className="idea-grid">
        {ideas.map((idea, i) => (
          <article key={i} className="idea">
            <span className="idea-num">{i + 1}</span>
            <h3>{idea.title}</h3>
            <p><b>Hook:</b> {idea.hook}</p>
            <ol>{idea.shots.map((s, j) => <li key={j}>{s}</li>)}</ol>
            <p className="muted">Caption: {idea.caption}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function Projects({ say }) {
  const [projects, setProjects] = useState(null);
  const load = useCallback(async () => {
    try { setProjects((await api("/api/projects")).projects); }
    catch (e) { say(e.message, "err"); setProjects([]); }
  }, [say]);
  useEffect(() => { load(); }, [load]);
  async function del(id) {
    if (!confirm("Project delete karein?")) return;
    await api("/api/projects", { method: "DELETE", body: { id } }).catch((e) => say(e.message, "err"));
    load();
  }
  return (
    <section className="panel">
      <div className="panel-head"><h2>Saved Projects</h2>
        <span className="muted">Edit plan save hota hai; video file device par hai — dobara kholne par wahi file Editor me select karo.</span></div>
      {projects === null && <p className="muted">Load ho raha hai…</p>}
      {projects?.length === 0 && <p className="muted">Abhi koi project nahi. Editor me video edit karke “Project save” dabao.</p>}
      <div className="project-list">
        {projects?.map((p) => (
          <article key={p.id} className="project">
            <div>
              <b>{p.title}</b>
              <div className="muted">{p.niche || ""} · {p.data?.fileName || ""} ·
                {" "}{p.data?.segments?.filter((s) => s.keep).length || 0} keep segments ·
                {" "}{new Date(p.updated_at).toLocaleDateString("en-IN")}</div>
              {p.data?.hashtags?.length > 0 && <div className="muted">{p.data.hashtags.join(" ")}</div>}
            </div>
            <button className="danger-ghost" onClick={() => del(p.id)}>Delete</button>
          </article>
        ))}
      </div>
    </section>
  );
}

function Account({ user, ig, say, refreshMe, onDeleted }) {
  const [del, setDel] = useState({ confirm: "", password: "", code: "" });
  const [busy, setBusy] = useState(false);
  async function deleteAccount(e) {
    e.preventDefault();
    if (!confirm("Pakka? Account aur saara data hamesha ke liye delete ho jayega.")) return;
    setBusy(true);
    try {
      await api("/api/auth/account", { method: "DELETE", body: del });
      say("Account delete ho gaya. Saara data gaya.");
      onDeleted();
    } catch (err) { say(err.message, "err"); }
    setBusy(false);
  }
  return (
    <section className="panel">
      <div className="panel-head"><h2>Account</h2></div>
      <div className="card">
        <p><b>{user.name || "—"}</b></p>
        <p className="muted">
          {user.email ? `Email: ${user.email}` : "Instagram-only account (email nahi)"}<br />
          Two-step: {user.totpEnabled ? "✅ on" : "—"}<br />
          Instagram: {ig ? `✅ @${ig.username} connected` : "connected nahi"}
        </p>
        {!ig && <p className="muted">Instagram link karna hai to Analyzer tab se connect karo — link sirf logged-in rehte hue hota hai, kabhi chupke se auto-link nahi.</p>}
      </div>
      <div className="card danger">
        <h3>Account delete karo</h3>
        <p className="muted">Account, saved Instagram token, projects aur analyses — sab hamesha ke liye delete.
          Tareeka <a href="/data-deletion">Data Deletion page</a> par bhi likha hai.</p>
        <form onSubmit={deleteAccount} className="bio-form">
          <label>Pakka karne ke liye DELETE likho<input required value={del.confirm}
            onChange={(e) => setDel({ ...del, confirm: e.target.value })} placeholder="DELETE" /></label>
          {user.hasPassword && (
            <label>Password<input type="password" required value={del.password}
              onChange={(e) => setDel({ ...del, password: e.target.value })} /></label>
          )}
          {user.totpEnabled && (
            <label>Authenticator code<input required value={del.code} maxLength={6} inputMode="numeric"
              onChange={(e) => setDel({ ...del, code: e.target.value })} placeholder="123456" /></label>
          )}
          <button className="danger-btn" disabled={busy}>{busy ? "Delete ho raha hai…" : "Hamesha ke liye delete karo"}</button>
        </form>
      </div>
    </section>
  );
}

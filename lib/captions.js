// Caption presets + transcription segment validation (shared client/server, pure).

export const CAPTION_PRESETS = [
  { id: "hormozi", name: "Viral Bold", font: "'Anton','Hind',sans-serif", weight: 400,
    color: "#ffe600", highlight: "#ffffff", bg: "transparent", outline: "rgba(0,0,0,.9)",
    shadow: "0 3px 0 rgba(0,0,0,.85)", position: "center", uppercase: true, animation: "pop", radius: 0 },
  { id: "karaoke", name: "Karaoke Highlight", font: "'Archivo Black','Hind',sans-serif", weight: 400,
    color: "#ffffff", highlight: "#c8f169", bg: "rgba(0,0,0,.55)", outline: "rgba(0,0,0,.9)",
    shadow: "0 2px 10px rgba(0,0,0,.6)", position: "bottom", uppercase: false, animation: "karaoke", radius: 14 },
  { id: "desi", name: "Desi Pop", font: "'Baloo 2','Hind',sans-serif", weight: 800,
    color: "#ffffff", highlight: "#ffd166", bg: "#ff5c39", outline: "transparent",
    shadow: "0 6px 18px rgba(0,0,0,.45)", position: "bottom", uppercase: false, animation: "pop", radius: 999 },
  { id: "minimal", name: "Clean Minimal", font: "'Poppins','Hind',sans-serif", weight: 600,
    color: "#ffffff", highlight: "#c8f169", bg: "rgba(10,10,16,.72)", outline: "transparent",
    shadow: "none", position: "bottom", uppercase: false, animation: "none", radius: 12 },
  { id: "neon", name: "Neon Glow", font: "'Space Grotesk','Hind',sans-serif", weight: 700,
    color: "#7df9ff", highlight: "#ff7ad9", bg: "transparent", outline: "rgba(0,20,30,.9)",
    shadow: "0 0 14px rgba(125,249,255,.9),0 0 34px rgba(125,249,255,.45)", position: "center", uppercase: true, animation: "karaoke", radius: 0 },
  { id: "news", name: "News Bar", font: "'Hind',sans-serif", weight: 700,
    color: "#ffffff", highlight: "#ffd166", bg: "rgba(0,0,0,.88)", outline: "transparent",
    shadow: "none", position: "bottom", uppercase: false, animation: "typewriter", radius: 4 },
  { id: "hand", name: "Handwritten", font: "'Caveat','Hind',cursive", weight: 700,
    color: "#fff7d6", highlight: "#ffb3a0", bg: "transparent", outline: "rgba(60,30,0,.85)",
    shadow: "0 2px 8px rgba(0,0,0,.7)", position: "bottom", uppercase: false, animation: "none", radius: 0 },
];
export const presetById = (id) => CAPTION_PRESETS.find((p) => p.id === id) || CAPTION_PRESETS[0];

const clean = (v, max) => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const clampT = (v, dur) => Math.max(0, Math.min(dur, Number(v) || 0));

// AI transcription output ko validate/clamp karo. Kabhi bharosa mat karo raw par.
export function sanitizeSegments(raw, duration) {
  const dur = Math.max(0, Number(duration) || 0);
  if (!Array.isArray(raw) || !dur) return [];
  return raw.slice(0, 300).map((s) => {
    const start = clampT(s?.start, dur);
    const end = clampT(s?.end, dur);
    const text = clean(s?.text, 200);
    const words = (Array.isArray(s?.words) ? s.words : []).slice(0, 40).map((w) => ({
      w: clean(w?.w ?? w?.word, 40),
      start: clampT(w?.start, dur), end: clampT(w?.end, dur),
    })).filter((w, i, arr) => w.w && w.end > w.start && w.start >= start - 0.5 && w.end <= end + 0.5);
    return { start: +start.toFixed(2), end: +end.toFixed(2), text, ...(words.length ? { words } : {}) };
  }).filter((s) => s.text && s.end > s.start)
    .sort((a, b) => a.start - b.start);
}

// Karaoke/typewriter ke liye: segment ke andar kitna hissa ho gaya (0..1)
export function segProgress(seg, t) {
  if (!seg || seg.end <= seg.start) return 0;
  return Math.max(0, Math.min(1, (t - seg.start) / (seg.end - seg.start)));
}

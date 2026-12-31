import { scrub } from "./crypto.js";

// Server-side Gemini calls. Key never leaves the server.
export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

const MODELS = () =>
  process.env.GEMINI_MODEL
    ? [process.env.GEMINI_MODEL, "gemini-2.5-flash"]
    : ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"];

// parts: array of Gemini parts ({text} or {inline_data:{mime_type,data}})
// Returns parsed JSON object (model is asked for JSON via responseMimeType).
export async function geminiJson(parts, { temperature = 0.7, timeoutMs = 60000 } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    const e = new Error("GEMINI_API_KEY set nahi hai.");
    e.code = "SETUP";
    throw e;
  }
  let lastStatus = 0;
  for (const model of MODELS()) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let res;
      try {
        res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json", "x-goog-api-key": key },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: { responseMimeType: "application/json", temperature },
            }),
            signal: AbortSignal.timeout(timeoutMs),
          }
        );
      } catch {
        lastStatus = 0;
        continue;
      }
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
        try {
          return JSON.parse(text);
        } catch {
          throw new Error("AI ka jawab samajh nahi aaya. Dobara try karo.");
        }
      }
      lastStatus = res.status;
      console.error("Gemini error:", scrub(`${res.status} ${model}`));
      if (res.status === 404) break; // model nahi mila, agla model
      if (res.status === 429 || res.status === 503) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      break;
    }
  }
  const e = new Error(lastStatus === 429
    ? "AI abhi busy hai (rate limit). Thodi der baad try karo."
    : "AI se jawab nahi mila. Dobara try karo.");
  e.status = 502;
  throw e;
}

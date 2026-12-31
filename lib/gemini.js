import { scrub } from "./crypto.js";

// Server-side Gemini calls. Key never leaves the server.
export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY);
}

// Model list: nayi/free keys par purane model (gemini-2.5-flash) 404 dete
// hain — ye AI Prompt App par asal me hua tha. Isliye pehle naye flash-lite
// variants, phir latest alias, aakhir me purane model backup ke roop me.
// 404 aaye to agla model try hota hai, isliye list lambi rakhna safe hai.
export const DEFAULT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-3.1-flash-lite",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

export function geminiModels(envModel) {
  const list = envModel ? [envModel, ...DEFAULT_MODELS] : [...DEFAULT_MODELS];
  return [...new Set(list.map((m) => String(m).trim()).filter(Boolean))];
}

// HTTP status -> user ko dikhane layak Hinglish wajah.
export function geminiErrorMessage(status) {
  if (status === 429) return "AI abhi busy hai (free limit/rate limit). Thodi der baad dobara try karo.";
  if (status === 404) return "AI model is key par available nahi hai. Thodi der baad dobara try karo; baar-baar ho to key/model setup check karna padega.";
  if (status === 400 || status === 401 || status === 403)
    return "AI key accept nahi ho rahi (galat ya band key). Server par GEMINI_API_KEY check karna padega.";
  if (status === 503) return "AI server abhi overloaded hai. Ek minute baad dobara try karo.";
  return "AI se jawab nahi mila. Dobara try karo.";
}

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
  for (const model of geminiModels(process.env.GEMINI_MODEL)) {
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
          // Ek model ne kharab JSON diya — poori request fail karne ke
          // bajaye agla model try karo.
          lastStatus = 502;
          console.error("Gemini bad JSON:", scrub(model));
          break;
        }
      }
      lastStatus = res.status;
      console.error("Gemini error:", scrub(`${res.status} ${model}`));
      if (res.status === 404) break; // model is key par nahi hai, agla model
      if (res.status === 429 || res.status === 503) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      break;
    }
  }
  const e = new Error(geminiErrorMessage(lastStatus));
  e.status = 502;
  throw e;
}

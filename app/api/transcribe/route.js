import { currentUser, json, err } from "../../../lib/auth.js";
import { readJson, originOk, clientIp, rateLimit, tooMany } from "../../../lib/security.js";
import { geminiJson } from "../../../lib/gemini.js";
import { sanitizeSegments } from "../../../lib/captions.js";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// Speech-to-text (Whisper-style) — asal me Gemini audio transcription hai,
// OpenAI Whisper NAHI (koi OpenAI key nahi hai). Audio sirf memory me
// process hoti hai, server par store nahi hoti. Client 90s ke chunks
// bhejta hai (16kHz mono WAV) taaki Vercel body limit ke andar rahe.
const MAX_AUDIO_B64 = 4_000_000; // ~3MB WAV ≈ 90s @16kHz mono 16-bit
const MAX_CHUNK_SECONDS = 120;

export async function POST(req) {
  try {
    if (!originOk(req)) return json({ error: "Galat request hai." }, 403);
    const user = await currentUser(req);
    if (!user) return json({ error: "Pehle login karo." }, 401);
    if (!(await rateLimit(`transcribe-user:${user.id}`, 30, 3600))) return tooMany();
    if (!(await rateLimit(`transcribe-ip:${clientIp(req)}`, 60, 3600))) return tooMany();
    const body = await readJson(req, MAX_AUDIO_B64 + 100_000);
    const audio = body.audio;
    const duration = Number(body.duration);
    const script = body.script === "hinglish" ? "hinglish" : "original";
    if (typeof audio !== "string" || audio.length < 1000 || audio.length > MAX_AUDIO_B64
        || !/^[A-Za-z0-9+/=]+$/.test(audio)
        || !(duration > 0) || duration > MAX_CHUNK_SECONDS)
      return json({ error: "Audio chunk sahi nahi aaya. Chhoti video se try karo." }, 400);

    const scriptRule = script === "hinglish"
      ? "Hindi/Hinglish boli ho to Roman script (Hinglish) me likho, jaise 'aaj hum baat karenge'. English English me hi rahe."
      : "Jo language boli gayi hai, caption usi language aur uske natural script me likho (Hindi hai to Devanagari, English hai to English). Translate bilkul mat karo.";
    const ai = await geminiJson([
      { text: `Tum ek speech-to-text transcription engine ho. Is audio me jo bola gaya hai, use word-by-word transcribe karo.
${scriptRule}
Audio ki lambai ${duration.toFixed(1)} seconds hai. Captions ko chhote phrases me todo (har phrase 2-7 shabd, takreeban 1-3 second). Har phrase ke start/end seconds do, aur har shabd ke bhi start/end seconds do. Bina boli wale hisse (music/silence) skip karo. Kuch invent mat karo; samajh na aaye to woh hissa chhod do.
Sirf JSON do: {"language":"boli gayi language ka naam","segments":[{"start":0.0,"end":2.4,"text":"phrase","words":[{"w":"shabd","start":0.0,"end":0.4}]}]}` },
      { inline_data: { mime_type: "audio/wav", data: audio } },
    ], { temperature: 0, timeoutMs: 110000 });

    const segments = sanitizeSegments(ai?.segments, duration);
    if (!segments.length)
      return json({ error: "Audio me boli samajh nahi aayi. Saaf awaaz wali video try karo." }, 502);
    return json({ segments, language: String(ai?.language || "").slice(0, 40) });
  } catch (e) { return err(e); }
}

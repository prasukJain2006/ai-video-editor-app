import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";

process.env.TOKEN_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");
process.env.INSTAGRAM_APP_SECRET = "test-secret-value-123456";

const { encryptSecret, decryptSecret, scrub, encryptionConfigured } = await import("../lib/crypto.js");

test("token encrypt/decrypt round-trip, ciphertext me plain token nahi", () => {
  const token = "IGQVJ-fake-test-token-abcdef";
  const enc = encryptSecret(token);
  assert.ok(!enc.includes(token));
  assert.equal(decryptSecret(enc), token);
  // har baar alag IV -> alag ciphertext
  assert.notEqual(encryptSecret(token), enc);
});

test("galat key se decrypt fail hota hai", () => {
  const enc = encryptSecret("secret-token");
  process.env.TOKEN_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");
  assert.throws(() => decryptSecret(enc));
});

test("scrub secrets aur tokens hata deta hai", () => {
  const s = scrub("error client_secret=test-secret-value-123456 access_token=IGQVJabcdefghijklmnop ok");
  assert.ok(!s.includes("test-secret-value"));
  assert.ok(!s.includes("IGQVJabcdefghijklmnop"));
});

test("encryptionConfigured sahi key par true", () => {
  process.env.TOKEN_ENCRYPTION_KEY = crypto.randomBytes(32).toString("base64");
  assert.equal(encryptionConfigured(), true);
  process.env.TOKEN_ENCRYPTION_KEY = "chhoti-key";
  assert.equal(encryptionConfigured(), false);
});

const { sanitizeSegments, CAPTION_PRESETS, segProgress } = await import("../lib/captions.js");
test("transcription segments clamp/sort/filter hote hain", () => {
  const out = sanitizeSegments([
    { start: 5, end: 99, text: "  dusra   phrase ", words: [{ w: "dusra", start: 5, end: 5.5 }, { w: "x", start: 50, end: 51 }] },
    { start: 0, end: 2, text: "pehla" },
    { start: 3, end: 3, text: "zero" },
    { start: 1, end: 2, text: "" },
    "garbage",
  ], 10);
  assert.equal(out.length, 2);
  assert.equal(out[0].text, "pehla");
  assert.equal(out[1].end, 10);
  assert.equal(out[1].words.length, 1);
});
test("caption presets kam se kam 6, sabke font/animation valid", () => {
  assert.ok(CAPTION_PRESETS.length >= 6);
  for (const p of CAPTION_PRESETS) {
    assert.ok(p.font && p.color && p.name);
    assert.ok(["none", "pop", "karaoke", "typewriter"].includes(p.animation));
    assert.ok(["bottom", "center", "top"].includes(p.position));
  }
  assert.equal(segProgress({ start: 2, end: 4 }, 3), 0.5);
  assert.equal(segProgress({ start: 2, end: 4 }, 99), 1);
});

const { geminiModels, geminiErrorMessage, DEFAULT_MODELS } = await import("../lib/gemini.js");
test("gemini model list: naye model pehle, purane backup, duplicate nahi", () => {
  // nayi key par gemini-2.5-flash 404 deta hai — wo pehle nahi hona chahiye
  assert.notEqual(DEFAULT_MODELS[0], "gemini-2.5-flash");
  assert.ok(DEFAULT_MODELS.includes("gemini-flash-latest"));
  assert.ok(DEFAULT_MODELS.includes("gemini-2.5-flash")); // purani key ke liye backup
  assert.equal(new Set(geminiModels()).size, geminiModels().length);
  const withEnv = geminiModels("gemini-3.5-flash-lite");
  assert.equal(withEnv[0], "gemini-3.5-flash-lite");
  assert.equal(new Set(withEnv).size, withEnv.length); // env wala duplicate nahi
  assert.equal(geminiModels(" custom-model ")[0], "custom-model");
});
test("gemini error message status ke hisaab se Hinglish wajah deta hai", () => {
  assert.match(geminiErrorMessage(429), /limit/);
  assert.match(geminiErrorMessage(404), /model/);
  assert.match(geminiErrorMessage(403), /key/);
  assert.match(geminiErrorMessage(503), /overloaded/);
  assert.ok(geminiErrorMessage(0).length > 10);
});

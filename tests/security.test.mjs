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

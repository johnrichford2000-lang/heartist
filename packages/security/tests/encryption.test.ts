/**
 * File: packages/security/tests/encryption.test.ts
 * Purpose: Unit tests for AES-256-GCM authenticated encryption, tamper rejection,
 *          wrong-key rejection, SHA-256 hashing, secure token generation, and
 *          constant-time digest comparison.
 * Parent / Consumers: Executed via `npm run test:security` (`node --test`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  encryptString,
  decryptString,
  hashSha256,
  generateSecureToken,
  timingSafeEqualHex,
} from "../src/encryption.ts";

const TEST_KEY_A = crypto.randomBytes(32).toString("base64");
const TEST_KEY_B = crypto.randomBytes(32).toString("base64");
const TEST_HEX_KEY = crypto.randomBytes(32).toString("hex");

test("encryptString and decryptString round-trip UTF-8 JSON payloads with base64 and hex keys", () => {
  const payload = JSON.stringify({
    email: "leader@heartistportal.com",
    role: "Admin",
    issuedAt: "2026-12-21T00:00:00Z",
  });

  const cipherBase64 = encryptString(payload, TEST_KEY_A);
  assert.ok(cipherBase64.startsWith("v1:"));
  assert.notEqual(cipherBase64, payload);
  assert.equal(decryptString(cipherBase64, TEST_KEY_A), payload);

  const cipherHex = encryptString(payload, TEST_HEX_KEY);
  assert.equal(decryptString(cipherHex, TEST_HEX_KEY), payload);
});

test("encryptString produces distinct ciphertexts for identical plaintexts (random IV)", () => {
  const c1 = encryptString("same-secret", TEST_KEY_A);
  const c2 = encryptString("same-secret", TEST_KEY_A);
  assert.notEqual(c1, c2);
  assert.equal(decryptString(c1, TEST_KEY_A), "same-secret");
  assert.equal(decryptString(c2, TEST_KEY_A), "same-secret");
});

test("decryptString rejects tampered ciphertext or wrong key", () => {
  const envelope = encryptString("sensitive-invite-payload", TEST_KEY_A);

  // Wrong key must fail GCM authentication
  assert.throws(() => decryptString(envelope, TEST_KEY_B));

  // Tampered ciphertext byte must fail GCM authentication
  const parts = envelope.split(":");
  const tamperedBuf = Buffer.from(parts[3], "base64");
  tamperedBuf[0] ^= 0xff;
  parts[3] = tamperedBuf.toString("base64");
  assert.throws(() => decryptString(parts.join(":"), TEST_KEY_A));

  // Malformed envelope must throw
  assert.throws(() => decryptString("not-a-valid-envelope", TEST_KEY_A));
});

test("hashSha256, generateSecureToken, and timingSafeEqualHex behave deterministically and safely", () => {
  const h1 = hashSha256("heartist-token-123");
  const h2 = hashSha256("heartist-token-123");
  const h3 = hashSha256("heartist-token-456");

  assert.equal(h1.length, 64);
  assert.equal(timingSafeEqualHex(h1, h2), true);
  assert.equal(timingSafeEqualHex(h1, h3), false);
  assert.equal(timingSafeEqualHex("abc", "abcd"), false);
  assert.equal(timingSafeEqualHex("zzzz", "zzzz"), false);

  const t1 = generateSecureToken(32);
  const t2 = generateSecureToken(32);
  assert.notEqual(t1, t2);
  assert.ok(t1.length >= 40);
});

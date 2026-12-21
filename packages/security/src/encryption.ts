/**
 * File: packages/security/src/encryption.ts
 * Purpose: Provides FIPS-standard authenticated encryption (AES-256-GCM),
 *          deterministic SHA-256 hashing, cryptographically secure random token
 *          generation, and constant-time digest comparison using Node's native
 *          node:crypto module.
 * Parent / Consumers: Server-only module exported via `@heartist/security/server`
 *                     and consumed by admin invite routes, audit logger (IP hashing),
 *                     and idempotency payload fingerprinting.
 */

import crypto from "node:crypto";

// AES-256-GCM protocol constants
const CIPHER_VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const KEY_BYTE_LENGTH = 32;
const IV_BYTE_LENGTH = 12;
const AUTH_TAG_BYTE_LENGTH = 16;

/**
 * Resolves and validates a 32-byte encryption key from an explicit argument
 * or the server-only HEARTIST_ENCRYPTION_KEY environment variable.
 *
 * Accepts either a 64-char hex string or a base64-encoded 32-byte buffer.
 *
 * @param explicitKey - Optional key override (primarily for isolated unit tests)
 * @returns 32-byte key Buffer
 * @throws Error if key is missing or does not decode to exactly 32 bytes
 */
function resolveKeyBuffer(explicitKey?: string): Buffer {
  const rawKey = (explicitKey ?? process.env.HEARTIST_ENCRYPTION_KEY ?? "").trim();
  if (!rawKey) {
    throw new Error(
      "Missing server-only HEARTIST_ENCRYPTION_KEY environment variable."
    );
  }

  // Support both 64-character hex keys and standard base64 32-byte keys
  const isHexKey = /^[0-9a-fA-F]{64}$/.test(rawKey);
  const keyBuf = isHexKey
    ? Buffer.from(rawKey, "hex")
    : Buffer.from(rawKey, "base64");

  if (keyBuf.length !== KEY_BYTE_LENGTH) {
    throw new Error(
      `Invalid HEARTIST_ENCRYPTION_KEY length: expected ${KEY_BYTE_LENGTH} bytes, received ${keyBuf.length} bytes.`
    );
  }

  return keyBuf;
}

/**
 * Encrypts a UTF-8 plaintext string using AES-256-GCM with a freshly generated
 * 12-byte random IV and 16-byte authentication tag.
 *
 * Output format: `v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>`
 *
 * @param plaintext - Sensitive text or JSON string to protect
 * @param keyOverride - Optional explicit key for testing
 * @returns Authenticated ciphertext envelope string
 */
export function encryptString(plaintext: string, keyOverride?: string): string {
  const key = resolveKeyBuffer(keyOverride);
  const iv = crypto.randomBytes(IV_BYTE_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_BYTE_LENGTH,
  });

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    CIPHER_VERSION,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/**
 * Decrypts and authenticates an AES-256-GCM envelope produced by encryptString().
 * Fails closed if the version prefix, IV, auth tag, or ciphertext was tampered with.
 *
 * @param envelope - Ciphertext envelope (`v1:<iv>:<tag>:<ciphertext>`)
 * @param keyOverride - Optional explicit key for testing
 * @returns Verified UTF-8 plaintext string
 * @throws Error if format is malformed or authentication tag verification fails
 */
export function decryptString(envelope: string, keyOverride?: string): string {
  const key = resolveKeyBuffer(keyOverride);
  const parts = envelope.split(":");
  if (parts.length !== 4 || parts[0] !== CIPHER_VERSION) {
    throw new Error("Malformed encrypted payload envelope.");
  }

  const iv = Buffer.from(parts[1], "base64");
  const authTag = Buffer.from(parts[2], "base64");
  const ciphertext = Buffer.from(parts[3], "base64");

  if (iv.length !== IV_BYTE_LENGTH || authTag.length !== AUTH_TAG_BYTE_LENGTH) {
    throw new Error("Invalid IV or authentication tag length in encrypted envelope.");
  }

  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_BYTE_LENGTH,
  });
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}

/**
 * Computes a deterministic lowercase hexadecimal SHA-256 digest.
 * Used for hashing invite tokens, request fingerprints, and client IPs.
 *
 * @param value - Input string to hash
 * @returns 64-character lowercase hex SHA-256 digest
 */
export function hashSha256(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Generates a cryptographically strong, URL-safe opaque token.
 *
 * @param byteLength - Number of random bytes (default: 32 -> 43 URL-safe chars)
 * @returns Base64URL-encoded random token string
 */
export function generateSecureToken(byteLength = 32): string {
  if (!Number.isInteger(byteLength) || byteLength < 16 || byteLength > 128) {
    throw new Error("byteLength must be an integer between 16 and 128.");
  }
  return crypto.randomBytes(byteLength).toString("base64url");
}

/**
 * Performs a constant-time equality check on two hexadecimal digests to prevent
 * timing side-channel leaks during token verification.
 *
 * @param hexA - First hex digest
 * @param hexB - Second hex digest
 * @returns True if both strings are valid equal-length hex strings with identical bytes
 */
export function timingSafeEqualHex(hexA: string, hexB: string): boolean {
  if (
    typeof hexA !== "string" ||
    typeof hexB !== "string" ||
    hexA.length !== hexB.length ||
    hexA.length === 0 ||
    hexA.length % 2 !== 0
  ) {
    return false;
  }

  if (!/^[0-9a-fA-F]+$/.test(hexA) || !/^[0-9a-fA-F]+$/.test(hexB)) {
    return false;
  }

  const bufA = Buffer.from(hexA, "hex");
  const bufB = Buffer.from(hexB, "hex");
  return crypto.timingSafeEqual(bufA, bufB);
}

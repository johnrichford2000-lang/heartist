/**
 * File: packages/security/tests/validation.test.ts
 * Purpose: Unit tests for input validation helpers and recursive metadata
 *          secret redaction in packages/security/src/validation.ts.
 * Parent / Consumers: Executed via `npm run test:security` (`node --test`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  validateEmail,
  validateIdempotencyKey,
  validateAnnouncementPayload,
  validateUserAdminUpdatePayload,
  validateAdminInvitePayload,
  sanitizeMetadata,
} from "../src/validation.ts";

test("validateEmail normalizes valid emails and rejects malformed values", () => {
  const ok = validateEmail("  Admin@HeartistPortal.com ");
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.data, "admin@heartistportal.com");

  assert.equal(validateEmail("not-an-email").ok, false);
  assert.equal(validateEmail(null).ok, false);
});

test("validateIdempotencyKey enforces 16..128 URL-safe characters", () => {
  const valid = validateIdempotencyKey("550e8400-e29b-41d4-a716-446655440000");
  assert.equal(valid.ok, true);

  assert.equal(validateIdempotencyKey("short").ok, false);
  assert.equal(validateIdempotencyKey("invalid space key 1234567890").ok, false);
  assert.equal(validateIdempotencyKey(undefined).ok, false);
});

test("validateAnnouncementPayload trims, strips control chars, and enforces max length", () => {
  const valid = validateAnnouncementPayload({ content: "  Fusion Camp starts Friday!\u0000 " });
  assert.equal(valid.ok, true);
  if (valid.ok) assert.equal(valid.data.content, "Fusion Camp starts Friday!");

  assert.equal(validateAnnouncementPayload({ content: "   " }).ok, false);
  assert.equal(validateAnnouncementPayload({ content: "a".repeat(2001) }).ok, false);
});

test("validateUserAdminUpdatePayload enforces UUID, team allowlist, and at least one field", () => {
  const valid = validateUserAdminUpdatePayload({
    targetUserId: "12dc300a-f83a-43ca-aa3e-4a81c7813d43",
    team: "Green",
    badge: "Facilitator",
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.team, "green");
    assert.equal(valid.data.badge, "Facilitator");
  }

  // Bad UUID
  assert.equal(
    validateUserAdminUpdatePayload({ targetUserId: "not-a-uuid", team: "green" }).ok,
    false
  );
  // Unknown team color
  assert.equal(
    validateUserAdminUpdatePayload({
      targetUserId: "12dc300a-f83a-43ca-aa3e-4a81c7813d43",
      team: "rainbow-hack",
    }).ok,
    false
  );
  // Missing update fields
  assert.equal(
    validateUserAdminUpdatePayload({
      targetUserId: "12dc300a-f83a-43ca-aa3e-4a81c7813d43",
    }).ok,
    false
  );
});

test("validateAdminInvitePayload enforces email and expiry bounds", () => {
  const ok = validateAdminInvitePayload({ email: "NewAdmin@Church.org", expiresInHours: 24 });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.data.email, "newadmin@church.org");
    assert.equal(ok.data.expiresInHours, 24);
  }

  assert.equal(
    validateAdminInvitePayload({ email: "a@b.com", expiresInHours: 999 }).ok,
    false
  );
});

test("sanitizeMetadata recursively redacts secret keys and JWT/Bearer strings", () => {
  const cleaned = sanitizeMetadata({
    actionNote: "Updated badge",
    password: "SuperSecretPassword123!",
    nested: {
      accessToken: "raw-token-value",
      authorization: "Bearer abc.def.ghi",
      innocentKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.sig",
      safeField: "Facilitator",
    },
  });

  assert.equal(cleaned.actionNote, "Updated badge");
  assert.equal(cleaned.password, "[REDACTED]");
  const nested = cleaned.nested as Record<string, unknown>;
  assert.equal(nested.accessToken, "[REDACTED]");
  assert.equal(nested.authorization, "[REDACTED]");
  assert.equal(nested.innocentKey, "[REDACTED]");
  assert.equal(nested.safeField, "Facilitator");
});

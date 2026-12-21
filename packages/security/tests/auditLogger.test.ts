/**
 * File: packages/security/tests/auditLogger.test.ts
 * Purpose: Unit tests verifying append-only structured audit logging, client IP
 *          SHA-256 hashing, and strict secret redaction in auditLogger.ts.
 * Parent / Consumers: Executed via `npm run test:security` (`node --test`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  recordAuditEvent,
  type AuditLogStore,
  type PersistedAuditRow,
} from "../src/auditLogger.ts";
import { hashSha256 } from "../src/encryption.ts";

test("recordAuditEvent persists structured row with hashed IP and redacted secrets", async () => {
  const captured: PersistedAuditRow[] = [];
  const store: AuditLogStore = {
    async insert(row) {
      captured.push(row);
      return { id: "audit-uuid-001" };
    },
  };

  const result = await recordAuditEvent(store, {
    actorId: "admin-1",
    actorEmail: "AdminRichford@Gmail.com",
    action: "user.team.update",
    targetType: "profile",
    targetId: "user-9",
    idempotencyKey: "idem-key-1234567890",
    status: "success",
    clientIp: "203.0.113.42",
    metadata: {
      oldTeam: "green",
      newTeam: "black",
      password: "do-not-log-this",
      apiKey: "super-secret-key",
    },
  });

  assert.equal(result.ok, true);
  assert.equal(result.id, "audit-uuid-001");
  assert.equal(captured.length, 1);

  const row = captured[0];
  assert.equal(row.actor_email, "adminrichford@gmail.com");
  assert.equal(row.ip_hash, hashSha256("203.0.113.42"));
  assert.equal(row.metadata.oldTeam, "green");
  assert.equal(row.metadata.newTeam, "black");
  assert.equal(row.metadata.password, "[REDACTED]");
  assert.equal(row.metadata.apiKey, "[REDACTED]");
});

test("recordAuditEvent surfaces storage failures cleanly without throwing", async () => {
  const failingStore: AuditLogStore = {
    async insert() {
      return { error: "permission denied" };
    },
  };

  const result = await recordAuditEvent(failingStore, {
    actorId: null,
    actorEmail: "anonymous",
    action: "admin.login.denied",
    targetType: "auth",
    status: "denied",
  });

  assert.equal(result.ok, false);
  assert.equal(result.error, "permission denied");
});

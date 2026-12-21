/**
 * File: packages/security/tests/adminAuth.test.ts
 * Purpose: Unit and contract tests for fail-closed server-side administrator
 *          verification in packages/security/src/adminAuth.ts.
 * Parent / Consumers: Executed via `npm run test:security` (`node --test`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { verifyAdminRequest, normalizeAdminEmailList } from "../src/adminAuth.ts";

test("verifyAdminRequest returns 401 when Authorization header is missing", async () => {
  const req = new Request("https://admin.heartistportal.com/api/admin/auth/verify", {
    method: "POST",
  });

  const res = await verifyAdminRequest(req, {
    getUserByToken: async () => null,
    getAdminEmails: async () => ["heartistrichford@gmail.com"],
  });

  assert.equal(res.authorized, false);
  if (!res.authorized) assert.equal(res.status, 401);
});

test("verifyAdminRequest returns 401 for an invalid or expired JWT", async () => {
  const req = new Request("https://admin.heartistportal.com/api/admin/auth/verify", {
    method: "POST",
    headers: { Authorization: "Bearer expired-token" },
  });

  const res = await verifyAdminRequest(req, {
    getUserByToken: async () => null,
    getAdminEmails: async () => ["heartistrichford@gmail.com"],
  });

  assert.equal(res.authorized, false);
  if (!res.authorized) assert.equal(res.status, 401);
});

test("verifyAdminRequest returns 403 for a valid non-admin member", async () => {
  const req = new Request("https://admin.heartistportal.com/api/admin/auth/verify", {
    method: "POST",
    headers: { Authorization: "Bearer valid-member-jwt" },
  });

  const res = await verifyAdminRequest(req, {
    getUserByToken: async () => ({ id: "member-123", email: "member@church.org" }),
    getAdminEmails: async () => ["heartistrichford@gmail.com"],
  });

  assert.equal(res.authorized, false);
  if (!res.authorized) {
    assert.equal(res.status, 403);
    assert.equal(res.candidateActor?.email, "member@church.org");
  }
});

test("verifyAdminRequest fails closed (403) if admin allowlist lookup throws", async () => {
  const req = new Request("https://admin.heartistportal.com/api/admin/auth/verify", {
    method: "POST",
    headers: { Authorization: "Bearer valid-jwt" },
  });

  const res = await verifyAdminRequest(req, {
    getUserByToken: async () => ({ id: "admin-1", email: "heartistrichford@gmail.com" }),
    getAdminEmails: async () => {
      throw new Error("DB unreachable");
    },
  });

  assert.equal(res.authorized, false);
  if (!res.authorized) assert.equal(res.status, 403);
});

test("verifyAdminRequest returns authorized actor for valid allowlisted admin", async () => {
  const req = new Request("https://admin.heartistportal.com/api/admin/auth/verify", {
    method: "POST",
    headers: { Authorization: "Bearer valid-admin-jwt" },
  });

  const res = await verifyAdminRequest(req, {
    getUserByToken: async () => ({ id: "admin-1", email: "Leader@HeartistPortal.com" }),
    getAdminEmails: async () => normalizeAdminEmailList('["leader@heartistportal.com"]'),
  });

  assert.equal(res.authorized, true);
  if (res.authorized) {
    assert.equal(res.actor.id, "admin-1");
    assert.equal(res.actor.email, "leader@heartistportal.com");
  }
});

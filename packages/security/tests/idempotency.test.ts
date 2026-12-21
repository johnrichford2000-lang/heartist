/**
 * File: packages/security/tests/idempotency.test.ts
 * Purpose: Unit tests verifying deterministic request fingerprinting, single-execution
 *          replay caching, different-payload 409 conflict rejection, and in-progress
 *          concurrency conflict rejection in packages/security/src/idempotency.ts.
 * Parent / Consumers: Executed via `npm run test:security` (`node --test`).
 */

import test from "node:test";
import assert from "node:assert/strict";
import {
  computeRequestFingerprint,
  executeIdempotent,
  IdempotencyConflictError,
  type IdempotencyRecord,
  type IdempotencyStore,
} from "../src/idempotency.ts";

/**
 * In-memory IdempotencyStore double for isolated unit testing.
 */
function createMemoryIdempotencyStore(): IdempotencyStore {
  const map = new Map<string, IdempotencyRecord>();
  return {
    async get(scopedKey) {
      return map.get(scopedKey) ?? null;
    },
    async insertInProgress(record) {
      if (map.has(record.key)) return false;
      map.set(record.key, { ...record });
      return true;
    },
    async markCompleted(scopedKey, responseStatus, responseBody) {
      const existing = map.get(scopedKey);
      if (existing) {
        existing.status = "completed";
        existing.response_status = responseStatus;
        existing.response_body = responseBody;
      }
    },
    async deleteKey(scopedKey) {
      map.delete(scopedKey);
    },
  };
}

test("computeRequestFingerprint is invariant to object key ordering", () => {
  const h1 = computeRequestFingerprint("admin-1", "announcement.create", {
    a: 1,
    b: "hello",
  });
  const h2 = computeRequestFingerprint("admin-1", "announcement.create", {
    b: "hello",
    a: 1,
  });
  assert.equal(h1, h2);
});

test("executeIdempotent runs handler once and replays cached response on identical retry", async () => {
  const store = createMemoryIdempotencyStore();
  let executions = 0;

  const first = await executeIdempotent(store, {
    actorId: "admin-uuid-1",
    action: "announcement.create",
    clientKey: "idem-key-1234567890",
    payload: { content: "Camp starts tomorrow!" },
    handler: async () => {
      executions += 1;
      return { status: 201, body: { ok: true, id: 42 } };
    },
  });

  const replay = await executeIdempotent(store, {
    actorId: "admin-uuid-1",
    action: "announcement.create",
    clientKey: "idem-key-1234567890",
    payload: { content: "Camp starts tomorrow!" },
    handler: async () => {
      executions += 1;
      return { status: 201, body: { ok: true, id: 99 } };
    },
  });

  assert.equal(executions, 1);
  assert.equal(first.replayed, false);
  assert.equal(replay.replayed, true);
  assert.deepEqual(replay.body, { ok: true, id: 42 });
});

test("executeIdempotent rejects reused key with modified payload (409 Conflict)", async () => {
  const store = createMemoryIdempotencyStore();

  await executeIdempotent(store, {
    actorId: "admin-uuid-1",
    action: "user.update",
    clientKey: "idem-key-abcdef123456",
    payload: { targetUserId: "u1", team: "green" },
    handler: async () => ({ status: 200, body: { ok: true } }),
  });

  await assert.rejects(
    () =>
      executeIdempotent(store, {
        actorId: "admin-uuid-1",
        action: "user.update",
        clientKey: "idem-key-abcdef123456",
        payload: { targetUserId: "u1", team: "black" },
        handler: async () => ({ status: 200, body: { ok: true } }),
      }),
    (err: unknown) => err instanceof IdempotencyConflictError && err.statusCode === 409
  );
});

test("executeIdempotent rejects concurrent in_progress request with 409 Conflict", async () => {
  const store = createMemoryIdempotencyStore();
  const payload = { content: "Slow request" };
  const scopedKey = "admin-uuid-1:announcement.create:idem-in-progress-0001";

  await store.insertInProgress({
    key: scopedKey,
    actor_id: "admin-uuid-1",
    action: "announcement.create",
    request_hash: computeRequestFingerprint("admin-uuid-1", "announcement.create", payload),
    status: "in_progress",
    response_status: null,
    response_body: null,
    expires_at: new Date(Date.now() + 3600_000).toISOString(),
  });

  await assert.rejects(
    () =>
      executeIdempotent(store, {
        actorId: "admin-uuid-1",
        action: "announcement.create",
        clientKey: "idem-in-progress-0001",
        payload,
        handler: async () => ({ status: 201, body: { ok: true } }),
      }),
    (err: unknown) => err instanceof IdempotencyConflictError && err.statusCode === 409
  );
});

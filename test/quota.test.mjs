import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { isQuotaLimit, parseRetryAfterMs, quotaStatus, recordQuotaLimit, withQuotaReservation } from "../dist/quota.js";

test("quota ledger records provider cooldown and reports remaining time", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-quota-")); const path = join(dir, "quota.json"); const now = new Date("2026-12-18T12:00:00.000Z"); const entry = recordQuotaLimit(path, "opencode/free", { type: "provider.free-limit", retryAfterMs: 60000 }, now);
  assert.equal(entry?.blockedUntil, "2026-12-18T12:01:00.000Z"); assert.equal(quotaStatus(path, "opencode/free", new Date("2026-12-18T12:00:30.000Z")).coolingDown, true); assert.equal(quotaStatus(path, "opencode/free", new Date("2026-12-18T12:01:01.000Z")).coolingDown, false);
});

test("quota detection does not classify ordinary failures", async () => {
  const dir = await mkdtemp(join(tmpdir(), "harness-quota-noop-")); assert.equal(isQuotaLimit("provider.free-limit status 429"), true); assert.equal(parseRetryAfterMs("retryAfterMs: 1234"), 1234); assert.equal(isQuotaLimit("OpenCode exited with code 1"), false); assert.equal(recordQuotaLimit(join(dir, "quota.json"), "opencode/free", "syntax error"), null);
});
test("quota reservation serializes a selector slot", async () => { const dir = await mkdtemp(join(tmpdir(), "quota-lock-")); const path = join(dir, "quota.json"); assert.equal(withQuotaReservation(path, "opencode/free", () => "ok"), "ok"); assert.throws(() => withQuotaReservation(path, "opencode/free", () => { throw new Error("inner"); }), /inner/); });

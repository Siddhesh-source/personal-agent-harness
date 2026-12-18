import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { authorizeContainment, containmentStatus, probeContainmentBackends, proveContainment } from "../dist/containment.js";

const task = (trust) => ({ containment: { trust } });

test("trusted personal work remains available while containment limitation is visible", () => {
  const decision = authorizeContainment(task("trusted_personal")); assert.equal(decision.allowed, true); assert.equal(containmentStatus().enforced, false); assert.match(decision.reason, /trusted personal/);
});

test("untrusted work fails closed without an enforced backend", () => {
  const decision = authorizeContainment(task("untrusted")); assert.equal(decision.allowed, false); assert.match(decision.reason, /requires enforced/);
});

test("containment probe reports prerequisites without claiming enforcement", async () => {
  const result = await probeContainmentBackends();
  assert.equal(result.status.enforced, false);
  assert.ok(Array.isArray(result.candidates));
  assert.ok(result.candidates.every((candidate) => typeof candidate.installed === "boolean" && typeof candidate.usable === "boolean"));
});

test("containment proof stays unavailable without a usable backend", async () => {
  const proof = await proveContainment([{ name: "docker.exe", installed: false, usable: false, evidence: "absent" }]);
  assert.equal(proof.status, "unavailable");
  assert.equal(proof.backend, null);
});

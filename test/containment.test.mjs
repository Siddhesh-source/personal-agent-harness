import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { authorizeContainment, containmentStatus } from "../dist/containment.js";

const task = (trust) => ({ containment: { trust } });

test("trusted personal work remains available while containment limitation is visible", () => {
  const decision = authorizeContainment(task("trusted_personal")); assert.equal(decision.allowed, true); assert.equal(containmentStatus().enforced, false); assert.match(decision.reason, /trusted personal/);
});

test("untrusted work fails closed without an enforced backend", () => {
  const decision = authorizeContainment(task("untrusted")); assert.equal(decision.allowed, false); assert.match(decision.reason, /requires enforced/);
});

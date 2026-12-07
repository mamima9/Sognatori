import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPosition } from "../src/lib/adventureWorldSession.js";

test("large finite yaw remains normalized and finite", () => {
  const result = normalizeWorldPosition({ x: 0, z: 0, yaw: 1e308 });
  assert.ok(Number.isFinite(result.yaw));
  assert.ok(result.yaw >= -Math.PI && result.yaw <= Math.PI);
});

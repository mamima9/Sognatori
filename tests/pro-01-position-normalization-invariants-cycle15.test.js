import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPosition } from "../src/lib/adventureWorldSession.js";

test("world positions clamp coordinates and normalize yaw into the signed half-turn", () => {
  const position = normalizeWorldPosition({ x: 12000, y: -4, z: -12000, yaw: Math.PI * 5 });
  assert.deepEqual(position, { x: 10000, y: 0, z: -10000, yaw: -Math.PI });
});

test("world position normalization rejects arrays and non-finite coordinates", () => {
  assert.throws(() => normalizeWorldPosition([1, 0, 2]), TypeError);
  assert.throws(() => normalizeWorldPosition({ x: 0, z: Infinity }), TypeError);
});
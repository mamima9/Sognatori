import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("collision solver treats a malformed collider collection as empty", () => {
  const result = resolveAdventureWorldMovement(1, 2, 1, 0, { type: "rect", x: 2, z: 2, hw: 1, hd: 1 });
  assert.ok(Math.abs(result.x - 2) < 1e-9);
  assert.ok(Math.abs(result.z - 2) < 1e-9);
});

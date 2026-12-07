import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("swept movement stops at a solid wall while preserving motion along its face", () => {
  const result = resolveAdventureWorldMovement(0, 0, 2, 2, [
    { type: "rect", x: 1, z: 0, hw: 0.2, hd: 4 },
  ], { radius: 0.1, step: 0.05 });
  assert.ok(result.x < 0.71);
  assert.ok(result.z > 1.9);
});

test("malformed colliders and non-array collider inputs cannot crash movement", () => {
  assert.doesNotThrow(() => resolveAdventureWorldMovement(0, 0, 1, 0, [null, {}, { type: "rect", x: 0, z: 0, hw: -1, hd: 1 }]));
  assert.deepEqual(resolveAdventureWorldMovement(2, 3, 1, 1, null), { x: 3, z: 4 });
});
import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("normalizes inverted world bounds before applying movement", () => {
  const result = resolveAdventureWorldMovement(0, 0, -5, 0, [], {
    minX: 2, maxX: -2, minZ: 1, maxZ: -1,
  });
  assert.equal(result.x, -2);
  assert.equal(result.z, 0);
});

test("clamps an out-of-bounds spawn even when there is no movement", () => {
  const result = resolveAdventureWorldMovement(9, -9, 0, 0, [], {
    minX: -2, maxX: 2, minZ: -3, maxZ: 3,
  });
  assert.deepEqual(result, { x: 2, z: -3 });
});

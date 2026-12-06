import test from "node:test";
import assert from "node:assert/strict";
import { isAdventureWorldPositionBlocked, resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("collision queries safely reject malformed coordinates and collider collections", () => {
  assert.equal(isAdventureWorldPositionBlocked(NaN, 0, []), false);
  assert.equal(isAdventureWorldPositionBlocked(0, 0, null), false);
});

test("movement preserves the last finite position when deltas are invalid", () => {
  assert.deepEqual(resolveAdventureWorldMovement(2, 3, Infinity, 1, []), { x: 2, z: 3 });
});

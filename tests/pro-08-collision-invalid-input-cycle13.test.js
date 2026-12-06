import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("non-finite movement input cannot propagate NaN into world position", () => {
  assert.deepEqual(resolveAdventureWorldMovement(2, 3, NaN, 1, []), { x: 2, z: 3 });
  assert.deepEqual(resolveAdventureWorldMovement(Infinity, 3, 1, 1, []), { x: 0, z: 3 });
});
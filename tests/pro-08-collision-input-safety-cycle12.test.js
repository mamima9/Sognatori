import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("collision solver returns a finite stable position for invalid movement input", () => {
  assert.deepEqual(resolveAdventureWorldMovement(2, 3, Number.NaN, 4), { x: 2, z: 3 });
  assert.deepEqual(resolveAdventureWorldMovement(2, 3, 4, Number.POSITIVE_INFINITY), { x: 2, z: 3 });
});
import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("collision solver refuses an unbounded sweep rather than monopolizing a frame", () => {
  const start = { x: 2, z: -3 };
  assert.deepEqual(
    resolveAdventureWorldMovement(start.x, start.z, 1000, 0, [], { step: 0.1 }),
    start,
  );
  assert.deepEqual(
    resolveAdventureWorldMovement(NaN, start.z, 5, 5, []),
    { x: 0, z: start.z },
  );
});

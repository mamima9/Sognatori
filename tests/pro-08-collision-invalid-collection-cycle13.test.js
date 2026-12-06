import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("collision solver treats a malformed collider collection as empty", () => {
  assert.deepEqual(
    resolveAdventureWorldMovement(1, 2, 1, 0, { type: "rect", x: 2, z: 2, hw: 1, hd: 1 }),
    { x: 2, z: 2 },
  );
});
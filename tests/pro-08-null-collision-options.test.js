import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("collision solver accepts absent and null options without throwing", () => {
  const colliders = [{ type: "rect", x: 4, z: 0, hw: 0.5, hd: 1 }];
  assert.deepEqual(
    resolveAdventureWorldMovement(0, 0, 1, 0, colliders, null),
    resolveAdventureWorldMovement(0, 0, 1, 0, colliders, {}),
  );
});

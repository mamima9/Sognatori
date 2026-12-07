import test from "node:test";
import assert from "node:assert/strict";
import { isAdventureWorldPositionBlocked } from "../src/lib/adventureWorldCollision.js";
test("non-finite probe coordinates never report phantom collision blockers", () => {
  const wall = [{ type: "rect", x: 0, z: 0, hw: 1, hd: 1 }];
  assert.equal(isAdventureWorldPositionBlocked(Number.NaN, 0, wall), false);
  assert.equal(isAdventureWorldPositionBlocked(0, Number.POSITIVE_INFINITY, wall), false);
});
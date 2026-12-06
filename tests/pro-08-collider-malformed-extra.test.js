import test from "node:test";
import assert from "node:assert/strict";
import { isAdventureWorldPositionBlocked } from "../src/lib/adventureWorldCollision.js";

test("invalid collider geometry is ignored while valid geometry still blocks", () => {
  const malformed = [{ type: "rect", x: 0, z: 0, hw: -2, hd: 1 }, { type: "circle", x: NaN, z: 0, r: 2 }];
  assert.equal(isAdventureWorldPositionBlocked(0, 0, malformed, 0.2), false);
  assert.equal(isAdventureWorldPositionBlocked(0, 0, [{ type: "rect", x: 0, z: 0, hw: 1, hd: 1 }], 0.2), true);
});

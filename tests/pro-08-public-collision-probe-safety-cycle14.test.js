import test from "node:test";
import assert from "node:assert/strict";
import { isAdventureWorldPositionBlocked } from "../src/lib/adventureWorldCollision.js";

test("public collision probe safely rejects malformed collections and coordinates", () => {
  assert.equal(isAdventureWorldPositionBlocked(0, 0, null), false);
  assert.equal(isAdventureWorldPositionBlocked(Number.NaN, 0, []), false);
  assert.equal(isAdventureWorldPositionBlocked(0, 0, [], Number.NaN), false);
});

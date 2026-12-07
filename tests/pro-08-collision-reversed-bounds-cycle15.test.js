import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("reversed movement bounds are normalized before applying leftward movement", () => {
  const result = resolveAdventureWorldMovement(0, 0, -5, 0, [], { minX: 2, maxX: -2 });
  assert.equal(result.x, -2);
  assert.equal(result.z, 0);
});
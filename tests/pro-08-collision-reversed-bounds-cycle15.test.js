import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("reversed movement bounds are normalized instead of teleporting outside the interval", () => {
  const result = resolveAdventureWorldMovement(0, 0, 5, 0, [], { minX: 2, maxX: -2 });
  assert.ok(result.x >= -2 && result.x <= 2);
  assert.ok(Number.isFinite(result.z));
});
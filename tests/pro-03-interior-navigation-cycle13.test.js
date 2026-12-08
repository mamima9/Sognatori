import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureInteriorMovement, isAdventureInteriorPositionBlocked } from "../src/lib/adventureInteriorNavigation.js";

test("interior movement slides against furniture and remains inside authored bounds", () => {
  assert.equal(isAdventureInteriorPositionBlocked(2.5, -1.5, 0.2), true);
  const moved = resolveAdventureInteriorMovement(1.2, -1.5, 2, 0, 0.2);
  assert.ok(moved.x < 1.62);
  const bounded = resolveAdventureInteriorMovement(4.7, 0, 3, 0);
  assert.ok(bounded.x <= 4.8);
  assert.deepEqual(resolveAdventureInteriorMovement(2, 3, NaN, 1), { x: 2, z: 3 });
  assert.deepEqual(resolveAdventureInteriorMovement(Infinity, 3, 1, 1), { x: 0, z: 3 });
});
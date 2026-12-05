import assert from "node:assert/strict";
import test from "node:test";
import { isAdventureInteriorPositionBlocked, resolveAdventureInteriorMovement } from "../src/lib/adventureInteriorNavigation.js";

test("house navigation prevents walking through the central table", () => {
  assert.equal(isAdventureInteriorPositionBlocked(2.9, -1.7), true);
  const moved = resolveAdventureInteriorMovement(1.2, -1.7, 0.8, 0);
  assert.equal(moved.x, 1.2);
  assert.equal(moved.z, -1.7);
});

test("house navigation prevents entering the bookcase but preserves its reading approach", () => {
  assert.equal(isAdventureInteriorPositionBlocked(-4.8, -1.4), true);
  assert.equal(isAdventureInteriorPositionBlocked(-4.1, -1.4), false);
  const moved = resolveAdventureInteriorMovement(-4.1, -1.4, -0.5, 0);
  assert.equal(moved.x, -4.1);
});

test("house navigation slides along furniture and preserves the resident route", () => {
  const moved = resolveAdventureInteriorMovement(1.2, -1.7, 0.8, 0.6);
  assert.equal(moved.x, 1.2);
  assert.ok(moved.z > -1.7);
  const residentRoute = resolveAdventureInteriorMovement(0, 3, 0, -3.8);
  assert.equal(residentRoute.x, 0);
  assert.ok(residentRoute.z < -0.5);
});

test("house navigation clamps movement to the room without blocking the south exit", () => {
  assert.deepEqual(resolveAdventureInteriorMovement(0, 4.7, 0, 1), { x: 0, z: 4.85 });
  assert.deepEqual(resolveAdventureInteriorMovement(0, 0, -20, 0), { x: -4.8, z: 0 });
});

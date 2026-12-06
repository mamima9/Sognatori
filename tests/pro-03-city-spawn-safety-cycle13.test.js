import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldCitySpawn } from "../src/lib/adventureWorldCities.js";

test("city spawn descriptors are finite, immutable, and isolated per request", () => {
  const first = getAdventureWorldCitySpawn("amargenta");
  assert.deepEqual(first, { x: 0, y: 0, z: 3, yaw: 0 });
  assert.equal(Object.isFrozen(first), true);
  assert.ok(Object.values(first).every(Number.isFinite));
  assert.notEqual(first, getAdventureWorldCitySpawn("amargenta"));
});
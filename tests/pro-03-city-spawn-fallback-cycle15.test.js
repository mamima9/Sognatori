import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldCitySpawn } from "../src/lib/adventureWorldCities.js";

test("unknown city IDs resolve to a finite immutable safe spawn", () => {
  const first = getAdventureWorldCitySpawn("not-a-city");
  assert.ok(Object.values(first).every(Number.isFinite));
  assert.ok(Object.isFrozen(first));
  assert.deepEqual(getAdventureWorldCitySpawn("not-a-city"), { x: 0, y: 0, z: 3, yaw: 0 });
});
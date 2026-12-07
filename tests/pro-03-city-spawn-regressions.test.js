import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldCitySpawn, normalizeAdventureWorldCityId, ADVENTURE_WORLD_CITY_IDS } from "../src/lib/adventureWorldCities.js";

test("all canonical cities resolve to a finite immutable spawn and unknown IDs fall back safely", () => {
  for (const id of ADVENTURE_WORLD_CITY_IDS) {
    const spawn = getAdventureWorldCitySpawn(id);
    assert.deepEqual(spawn, { x: 0, y: 0, z: 3, yaw: 0 });
    assert.ok(Object.isFrozen(spawn));
    assert.ok(Object.values(spawn).every(Number.isFinite));
  }
  assert.equal(normalizeAdventureWorldCityId("../unknown"), "lumequieto");
});

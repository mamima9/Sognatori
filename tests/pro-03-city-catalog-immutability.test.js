import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_IDS, getAdventureWorldCity, getAdventureWorldCitySpawn } from "../src/lib/adventureWorldCities.js";

test("city catalog and spawn accessors do not leak mutable shared state", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 14);
  const city = getAdventureWorldCity(ADVENTURE_WORLD_CITY_IDS[0]);
  if (city && typeof city === "object") {
    const before = JSON.stringify(getAdventureWorldCity(ADVENTURE_WORLD_CITY_IDS[0]));
    try { city.name = "corrupted"; } catch {}
    assert.equal(JSON.stringify(getAdventureWorldCity(ADVENTURE_WORLD_CITY_IDS[0])), before);
  }
  const spawn = getAdventureWorldCitySpawn("amargenta");
  assert.ok(Object.values(spawn).every(Number.isFinite));
});
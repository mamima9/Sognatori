import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_IDS, ADVENTURE_WORLD_CITY_OPTIONS, getAdventureWorldCity, normalizeAdventureWorldCityId } from "../src/lib/adventureWorldCities.js";

test("the current canonical world contains exactly thirteen districts and excludes retired Lumequieto", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 13);
  assert.equal(new Set(ADVENTURE_WORLD_CITY_IDS).size, 13);
  assert.equal(ADVENTURE_WORLD_CITY_IDS.includes("lumequieto"), false);
  for (const id of ADVENTURE_WORLD_CITY_IDS) assert.equal(getAdventureWorldCity(id)?.id, id);
});

test("district option records remain immutable and unknown IDs use the current safe fallback", () => {
  assert.equal(ADVENTURE_WORLD_CITY_OPTIONS.length, 13);
  assert.equal(Object.isFrozen(ADVENTURE_WORLD_CITY_OPTIONS), true);
  for (const district of ADVENTURE_WORLD_CITY_OPTIONS) assert.equal(Object.isFrozen(district), true);
  assert.equal(normalizeAdventureWorldCityId("not-a-district"), "arabnite");
});

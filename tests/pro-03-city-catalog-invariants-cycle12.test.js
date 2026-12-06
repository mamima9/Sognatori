import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_IDS, ADVENTURE_WORLD_CITY_OPTIONS, getAdventureWorldCity } from "../src/lib/adventureWorldCities.js";

test("all fourteen canonical destinations have unique resolvable ids", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 14);
  assert.equal(new Set(ADVENTURE_WORLD_CITY_IDS).size, 14);
  for (const id of ADVENTURE_WORLD_CITY_IDS) {
    assert.equal(getAdventureWorldCity(id)?.id, id);
  }
  assert.equal(ADVENTURE_WORLD_CITY_OPTIONS.length, 14);
});
import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldCity, ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";

test("canonical city lookup resolves every destination exactly once", () => {
  for (const city of ADVENTURE_WORLD_CITY_OPTIONS) assert.equal(getAdventureWorldCity(city.id)?.id, city.id);
  assert.equal(new Set(ADVENTURE_WORLD_CITY_OPTIONS.map(city => city.id)).size, 14);
});
test("unknown string IDs use the documented safe spawn city", () => {
  assert.equal(getAdventureWorldCity("not-a-city")?.id, "lumequieto");
});

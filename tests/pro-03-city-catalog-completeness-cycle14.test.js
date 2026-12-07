import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_IDS, ADVENTURE_WORLD_CITY_OPTIONS, ADVENTURE_WORLD_CITY_HOUSE_SPOTS } from "../src/lib/adventureWorldCities.js";

test("all fourteen destinations have unique IDs and matching city definitions", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 14);
  assert.equal(new Set(ADVENTURE_WORLD_CITY_IDS).size, 14);
  assert.deepEqual(new Set(ADVENTURE_WORLD_CITY_OPTIONS.map(city => city.id)), new Set(ADVENTURE_WORLD_CITY_IDS));
});

test("six residential entrances remain represented by distinct coordinates", () => {
  assert.equal(ADVENTURE_WORLD_CITY_HOUSE_SPOTS.length, 6);
  assert.equal(new Set(ADVENTURE_WORLD_CITY_HOUSE_SPOTS.map(([x,z]) => x + ":" + z)).size, 6);
});
import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";
test("canonical city option records cannot be mutated by scene consumers", () => {
  assert.equal(Object.isFrozen(ADVENTURE_WORLD_CITY_OPTIONS), true);
  for (const city of ADVENTURE_WORLD_CITY_OPTIONS) assert.equal(Object.isFrozen(city), true);
});
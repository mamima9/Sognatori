import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldCitySpawn } from "../src/lib/adventureWorldCities.js";

test("unknown city IDs resolve to a finite safe spawn without leaking mutable state", () => {
  const first = getAdventureWorldCitySpawn("not-a-city");
  assert.ok(Object.values(first).every(Number.isFinite));
  const original = { ...getAdventureWorldCitySpawn("not-a-city") };
  first.x = 999999;
  assert.deepEqual(getAdventureWorldCitySpawn("not-a-city"), original);
});
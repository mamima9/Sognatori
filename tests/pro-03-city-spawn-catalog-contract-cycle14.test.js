import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_IDS, getAdventureWorldCity, getAdventureWorldCitySpawn, normalizeAdventureWorldCityId } from "../src/lib/adventureWorldCities.js";

test("all canonical destinations resolve and unknown ids safely normalize to Lumequieto", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 14);
  for (const id of ADVENTURE_WORLD_CITY_IDS) assert.equal(getAdventureWorldCity(id)?.id, id);
  assert.equal(normalizeAdventureWorldCityId("unknown-city"), "lumequieto");
  assert.equal(getAdventureWorldCity("unknown-city"), null);
});

test("the shared city spawn is finite, stable and immutable", () => {
  const spawn = getAdventureWorldCitySpawn("arabnite");
  assert.deepEqual(spawn, { x: 0, y: 0, z: 3, yaw: 0 });
  assert.ok(Object.isFrozen(spawn));
  for (const value of Object.values(spawn)) assert.ok(Number.isFinite(value));
});
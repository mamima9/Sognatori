import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_IDS, ADVENTURE_WORLD_CITY_HOUSE_SPOTS, createAdventureWorldCityCatalog } from "../src/lib/adventureWorldCities.js";
test("all thirteen canonical destinations have unique catalog entries",()=>{assert.equal(ADVENTURE_WORLD_CITY_IDS.length,13);assert.equal(new Set(ADVENTURE_WORLD_CITY_IDS).size,13);const catalog=createAdventureWorldCityCatalog();assert.deepEqual(catalog.map(c=>c.id),ADVENTURE_WORLD_CITY_IDS);assert.ok(catalog.every(c=>c.landmark&&c.biome));});
test("six residential entrances remain distinct",()=>{assert.equal(ADVENTURE_WORLD_CITY_HOUSE_SPOTS.length,6);assert.equal(new Set(ADVENTURE_WORLD_CITY_HOUSE_SPOTS.map(([x,z])=>x+":"+z)).size,6);});

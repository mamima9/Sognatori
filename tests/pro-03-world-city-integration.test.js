import test from "node:test"; import assert from "node:assert/strict"; import { getAdventureWorldCity } from "../src/lib/adventureWorldCities.js";
test("city lookup resolves canonical destinations and rejects unknown cities",()=>{assert.equal(getAdventureWorldCity("arabnite")?.city,"Arabnite");assert.equal(getAdventureWorldCity("amargenta")?.biome,"coffee");assert.equal(getAdventureWorldCity("not-a-city"),null);});

import { ADVENTURE_WORLD_CITY_IDS } from "../src/lib/adventureWorldCities.js";
test("the canonical city catalog contains fourteen unique destinations",()=>{assert.equal(ADVENTURE_WORLD_CITY_IDS.length,14);assert.equal(new Set(ADVENTURE_WORLD_CITY_IDS).size,14);});

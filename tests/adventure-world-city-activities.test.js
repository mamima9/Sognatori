import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_WORLD_CITY_IDS, createAdventureWorldCityCatalog } from "../src/lib/adventureWorldCities.js";

const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
const scene = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const catalog = createAdventureWorldCityCatalog();

test("all thirteen districts retain their authored attractions", () => {
  assert.deepEqual(catalog.map((city) => city.id), ADVENTURE_WORLD_CITY_IDS);
  assert.equal(catalog.length, 13);
  for (const city of catalog) {
    assert.ok(city.specials.length >= 4, city.id + " must keep its attractions");
  }
});

test("district attractions remain interactive and show their authored descriptions", () => {
  assert.match(scene, /legacySpecials\.forEach\(\(item,index\)=>addLegacyCitySpecial\(activeCity,item,index\)\)/);
  assert.match(scene, /type:"city-special",id:item\.id,name:item\.name,dialogue:item\.dialogue/);
  assert.match(route, /event\.type==="city-special"/);
  assert.match(route, /setAbilityToast\(event\.dialogue\|\|event\.name/);
});

test("district quiz and seal collection systems are removed from the playable world", () => {
  assert.doesNotMatch(route, /getAdventureCityActivity|AdventureWorldSystems|claimCityActivity|city_activity_claims|cityActivityDialog|SIGILLI DEI DISTRETTI|REGISTRO DEI 13 SIGILLI/);
  assert.doesNotMatch(scene, /city-activity|cityActivity|claimCityActivity/);
});

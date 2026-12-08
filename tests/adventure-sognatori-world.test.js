import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const campaign = read("../src/components/game/AdventureCampaign.jsx");
const lore = read("../src/lib/adventureCampaignData.js");
const books = read("../src/components/game/AdventureHouseInterior.jsx");
const quests = read("../src/lib/cityxiv/residentQuests.js");
const page = read("../src/pages/UnifiedAvventura3D.jsx");
const world = read("../src/components/Lumequieto3D.jsx");

test("Avventura copy describes a world inhabited by Sognatori", () => {
  for (const source of [campaign, lore, books, quests, page]) {
    assert.doesNotMatch(source, /\b(persona|persone|viandante|viandanti|viaggiatore|viaggiatori|abitante|abitanti|mercanti|Umani)\b/i);
  }
  assert.match(lore, /Sognatori della fazione Umano/);
  assert.match(books, /i sogni di Sognatori lontani/);
  assert.match(quests, /missioni dei Sognatori/);
  assert.match(page, /MISSIONE DEL SOGNATORE/);
  assert.doesNotMatch(page, /getAdventureCityActivity|AdventureWorldSystems|claimCityActivity/);
});

test("district edges are marked by faction-colored mountains and benches can be interacted with", () => {
  assert.match(world, /Catena montuosa colorata dalla fazione/);
  assert.match(world, /borderMountainMaterial/);
  assert.match(world, /ridgePoints/);
  assert.match(world, /interactables\.push\(\{type:"bench"/);
  assert.match(world, /name:"Panchina"/);
  assert.match(world, /ADVENTURE_CITY_BENCH_SPOTS\.forEach/);
});

test("the four elemental districts have distinct immersive environments", () => {
  const cities = read("../src/lib/adventureWorldCities.js");
  assert.match(cities, /theme: "ember-forge", biome: "lava"/);
  assert.match(cities, /theme: "ancient-grove", biome: "forest"/);
  assert.match(cities, /theme: "sky-terraces", biome: "cloud"/);
  assert.match(cities, /theme: "abyssal-reef", biome: "ocean"/);
  assert.match(world, /if\(activeCity\.id==="demone"\)/);
  assert.match(world, /flameOuter/);
  assert.match(world, /for\(let tongue=0;tongue<3;tongue\+\+\)/);
  assert.match(world, /if\(activeCity\.id==="marino"\)/);
  assert.match(world, /kelpMat/);
  assert.match(world, /coralGroup/);
  assert.match(world, /abyssGlow/);
  assert.match(world, /Fantastical underwater sky: bioluminescent stars and drifting water-clouds/);
  assert.match(world, /underwaterSkyStars/);
  assert.match(world, /underwaterWaterClouds/);
  assert.match(world, /starGlowMat/);
  assert.match(world, /waterCloudHighlight/);
  assert.match(world, /underwaterWaterClouds\.forEach/);
  assert.match(world, /if\(activeCity\.id==="nuvola"\)/);
  assert.match(world, /cloudShadow/);
  assert.match(world, /cloudFloor/);
  assert.match(world, /underside/);
  assert.match(world, /Cielo stellato e nuvole cromatiche leggere in tutti i 13 distretti/);
  assert.match(world, /districtStarPositions/);
  assert.match(world, /districtStarField/);
  assert.match(world, /const cloudPalettes=city\.id==="nuvola"/);
  assert.match(world, /districtSkyClouds\.forEach/);
  assert.doesNotMatch(world, /trialType:"four-sognatori-trial"/);
  assert.match(world, /if\(activeCity\.id==="natura"\)/);
  assert.match(world, /Dense forest wall around the walkable village/);
  assert.match(world, /ancientTrunkMat/);
});

test("visible world inhabitants use real roster Sognatori from their district faction", () => {
  assert.match(world, /ROSTER\.filter\(character=>character\.tipo===metadata\.faction\)/);
  assert.match(world, /name:sognatore\?\.nome\|\|name/);
  assert.match(world, /rosterId:sognatore\?\.id/);
  assert.match(world, /speciesCode:speciesIndex>=0/);
  assert.match(world, /districtGuideRosterId=guideCharacter\?\.id/);
  assert.match(world, /isDistrictGuide:true/);
  assert.match(world, /districtGuidesRegistered\.has\(districtId\)/);
  assert.match(world, /character\.id!==districtGuideRosterId/);
  assert.match(world, /pendingWildSognatori=\(activeCity\.wildRoster\|\|\[\]\)\.filter/);
  assert.match(world, /colliders\.push\(npcCollider\)/);
  assert.match(world, /houseEntry\.house\.resident=sognatoreName/);
  assert.doesNotMatch(world, /\\n\s+const sognatore/);
});

test("overworld district boundaries use a continuous rounded ridge without zig-zag peaks", () => {
 const source=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
 const ridge=source.slice(source.indexOf("const ridgePoints=[]"),source.indexOf("// Collider rettangolari sovrapposti",source.indexOf("const ridgePoints=[]")));
 assert.match(ridge,/Broad overlapping hill forms/);
 assert.match(ridge,/new THREE\.SphereGeometry\(1,24,16\)/);
 assert.doesNotMatch(ridge,/DodecahedronGeometry|shoulder|i%5|rotation\.y=i/);
});

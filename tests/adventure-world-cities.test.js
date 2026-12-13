import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { ADVENTURE_CITY_SPECIALS } from "../src/lib/adventureCitySpecials.js";
import { ADVENTURE_CITY_HOUSE_LAYOUTS, getAdventureCityHouseLayout, getAdventureHouseDoorApproach } from "../src/lib/adventureHousePlacement.js";
import {
  ADVENTURE_WORLD_CITY_BOUNDS,
  ADVENTURE_WORLD_CITY_HOUSE_SPOTS,
  ADVENTURE_WORLD_CITY_IDS,
  ADVENTURE_WORLD_CITY_OPTIONS,
  createAdventureWorldCityCatalog,
  getAdventureWorldCity,
  getAdventureWorldCitySpawn,
  normalizeAdventureWorldCityId,
} from "../src/lib/adventureWorldCities.js";

test("the 3D catalog contains the eleven legacy cities plus Arabnite and Amargenta", () => {
  const legacySource = readFileSync(new URL("../src/lib/adventureCampaignData.js", import.meta.url), "utf8");
  const block = legacySource.match(/export const ADVENTURE_CITIES = \[([\s\S]*?)\n\];/);
  assert.ok(block, "legacy city catalog must remain readable");
  const legacyIds = [...block[1].matchAll(/id:"([^"]+)"/g)]
    .map((match) => match[1])
    .filter((id) => !["arabnite", "amargenta"].includes(id))
    .sort();
  const catalogLegacyIds = ADVENTURE_WORLD_CITY_OPTIONS
    .map((city) => city.id)
    .filter((id) => !["arabnite", "amargenta"].includes(id))
    .sort();

  assert.equal(legacyIds.length, 11);
  assert.deepEqual(catalogLegacyIds, legacyIds);
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 13);
  assert.deepEqual(new Set(ADVENTURE_WORLD_CITY_IDS).size, 13);
  assert.ok(!ADVENTURE_WORLD_CITY_IDS.includes("lumequieto"));
  for (const extra of ["arabnite", "amargenta"]) {
    assert.ok(ADVENTURE_WORLD_CITY_IDS.includes(extra));
  }
});

test("every district has at least double the former walkable area and a connected frontier zone", () => {
  const previousArea = (18 - -18) * (18 - -39);
  const expandedArea = (ADVENTURE_WORLD_CITY_BOUNDS.maxX - ADVENTURE_WORLD_CITY_BOUNDS.minX)
    * (ADVENTURE_WORLD_CITY_BOUNDS.maxZ - ADVENTURE_WORLD_CITY_BOUNDS.minZ);
  assert.ok(expandedArea >= previousArea * 2);
  const renderer = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(renderer, /new THREE\.CircleGeometry\(9\.2,40\)/);
  assert.match(renderer, /frontierPlaza\.position\.set\(0,\.065,-58\)/);
  assert.match(renderer, /frontierMarker\.position\.set\(0,0,-58\)/);
  assert.match(renderer, /Stele del Confine/);
  assert.match(renderer, /Radura del Confine/);
  assert.match(renderer, /const ridgeHalfWidth=braciombraMode\?72:36,ridgeMinZ=braciombraMode\?-156:-78,ridgeMaxZ=braciombraMode\?50:25,ridgeStep=braciombraMode\?10\.4:5\.2/);
  assert.match(renderer, /ridgePoints\.push\(\[-ridgeHalfWidth,z\],\[ridgeHalfWidth,z\]\)/);
});

test("every city has its own 3D theme, landmark, palette and two exploration areas", () => {
  for (const city of ADVENTURE_WORLD_CITY_OPTIONS) {
    assert.ok(city.theme);
    assert.ok(city.landmark);
    assert.ok(city.sky && city.fog && city.ground && city.path && city.accent);
    assert.ok(city.areaA && city.areaB);
  }
  assert.equal(new Set(ADVENTURE_WORLD_CITY_OPTIONS.map((city) => city.theme)).size, 13);
});

test("Salmastra uses a Himalayan pink-salt palette and mineral crystal formations", () => {
  const salmastra = ADVENTURE_WORLD_CITY_OPTIONS.find((city) => city.id === "salato");
  assert.equal(salmastra.theme, "himalayan-pink-salt");
  assert.equal(salmastra.sky, "#f4d9d4");
  assert.equal(salmastra.ground, "#c98e83");
  assert.equal(salmastra.accent, "#f5b5a5");
  assert.match(salmastra.district, /sale rosa dell’Himalaya/i);
  const renderer = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(renderer, /Salato:\{wall:"#e7b9b0",trim:"#fff0e8",wood:"#9c625d",roof:"#c98279"\}/);
  assert.match(renderer, /saltShades=\["#fff1e9","#f3c6bb","#df9e91","#f8ded3"\]/);
});

test("legacy faction lore and residents are carried into the 3D city catalog", () => {
  const cities = ADVENTURE_WORLD_CITY_OPTIONS
    .filter((city) => !["arabnite", "amargenta"].includes(city.id))
    .map((city) => ({ id: city.id, city: city.city, faction: city.faction, x: 0, y: 0 }));
  const lore = Object.fromEntries(cities.map((city) => [city.id, {
    leader: "Leader " + city.id,
    npcs: [["Resident " + city.id, "Dialogue " + city.id]],
  }]));
  const catalog = createAdventureWorldCityCatalog(cities, lore);

  assert.equal(catalog.length, 13);
  const oldCity = getAdventureWorldCity(catalog, "demone");
  assert.equal(oldCity.leader, "Leader demone");
  assert.deepEqual(oldCity.npcs[0], {
    id: "demone-resident-0",
    name: "Resident demone",
    dialogue: "Dialogue demone",
  });
  assert.ok(getAdventureWorldCity(catalog, "arabnite").npcs.length >= 4);
  assert.ok(getAdventureWorldCity(catalog, "amargenta").npcs.length >= 3);
});

test("all legacy city points of interest and faction teams are preserved in the 3D catalog", () => {
  const legacyIds = Object.keys(ADVENTURE_CITY_SPECIALS);
  assert.equal(legacyIds.length, 11);
  let legacySpecialCount = 0;
  for (const cityId of legacyIds) {
    const city = ADVENTURE_WORLD_CITY_OPTIONS.find((entry) => entry.id === cityId);
    assert.ok(city, "missing 3D city " + cityId);
    const catalog = createAdventureWorldCityCatalog(
      [{ id: cityId, city: city.city, faction: city.faction, x: 0, y: 0 }],
      { [cityId]: { leader: "Leader", npcs: [["Resident", "Dialogue"]] } },
    );
    const restored = catalog.find((entry) => entry.id === cityId);
    assert.equal(restored.specials.length, 4, cityId + " must keep its four original special locations");
    assert.ok(restored.wildRoster.length > 0, cityId + " must keep its wild faction roster");
    assert.ok(restored.leaderTeam.length > 0, cityId + " must keep its faction leader team");
    legacySpecialCount += restored.specials.length;
  }
  assert.equal(legacySpecialCount, 44);
  for (const cityId of ["arabnite", "amargenta"]) {
    const city = ADVENTURE_WORLD_CITY_OPTIONS.find((entry) => entry.id === cityId);
    const catalog = createAdventureWorldCityCatalog([], {});
    const restored = catalog.find((entry) => entry.id === cityId);
    assert.equal(restored.specials.length, 4, cityId + " must have four authored points of interest");
    assert.ok(restored.wildRoster.length > 0, cityId + " must retain its unique roster");
  }
});

test("city IDs normalize safely and every city uses a stable shared spawn", () => {
  assert.equal(normalizeAdventureWorldCityId("arabnite"), "arabnite");
  assert.equal(normalizeAdventureWorldCityId("unknown"), "arabnite");
  assert.deepEqual(getAdventureWorldCitySpawn("amargenta"), { x: 0, y: 0, z: 3, yaw: 0 });
});

test("legacy city systems are connected to the unified 3D route", () => {
  const world = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  const route = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
  const album = readFileSync(new URL("../src/components/game/ArabniteCollectionPanel.jsx", import.meta.url), "utf8");
  const houses = readFileSync(new URL("../src/components/game/AdventureHouseInterior.jsx", import.meta.url), "utf8");
  assert.match(world, /ADVENTURE_WILD_AREAS/);
  assert.match(world, /const cityMode=Boolean\(city\)/);
  assert.match(world, /addLegacyCitySpecial/);
  assert.match(world, /addWildSognatore/);
  assert.match(world, /addArabnitePackPickup/);
  assert.match(world, /arabniteJarTargets/);
  assert.match(world, /getAdventureWorldAbility/);
  assert.match(route, /AdventureCampaign/);
  assert.match(route, /AdventureHouseInterior/);
  assert.match(route, /ArabniteCollectionPanel/);
  assert.match(route, /sognatore_arabnite_collect_pack/);
  assert.match(album, /openDefaultPack/);
  assert.match(album, /claimAdliReward/);
  assert.match(album, /ArabniteOnlineMarket/);
  assert.match(houses, /Il Registro dei Cinque Barattoli/);
});

test("faction boss victories award one idempotent Default card per user and city", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202612020003_adventure_boss_card_rewards.sql", import.meta.url),
    "utf8",
  );
  for (const leaderId of ["demone", "robot", "natura", "nuvola", "umano", "luce", "dolce", "marino", "orso", "mago", "salato"]) {
    assert.ok(migration.includes("'" + leaderId + "'"), "boss reward must allow " + leaderId);
  }
  assert.match(migration, /unique \(user_id, leader_id\)/i);
  assert.match(migration, /owner_id is null/i);
  assert.match(migration, /'ADVENTURE_BOSS'/i);
  assert.match(migration, /already_claimed/i);
  assert.match(migration, /grant execute on function public\.sognatore_adventure_boss_reward\(text\) to authenticated/i);

  const campaign = readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx", import.meta.url), "utf8");
  assert.match(campaign, /AdventureCampaign/);
  assert.match(campaign, /onAdventureEvent=\{handleAdventureEvent\}/);
  assert.match(campaign, /sognatore_adventure_boss_reward/);
});

test("the shared city RPC migration is host-only, allowlisted and resets the whole party", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202612020002_adventure_world_city_travel.sql", import.meta.url),
    "utf8",
  );
  for (const cityId of ADVENTURE_WORLD_CITY_IDS) {
    assert.ok(migration.includes("'" + cityId + "'"), "SQL must allow " + cityId);
  }
  assert.match(migration, /v_host is distinct from v_user/i);
  assert.match(migration, /p_city_id in \('arabnite', 'amargenta'\)/i);
  assert.match(migration, /v_user_email is distinct from 'bibitoeuro@gmail.com'/i);
  assert.match(migration, /v_status is distinct from 'playing'/i);
  assert.match(migration, /update public\.adventure_world_players[\s\S]*where session_id = p_session_id/i);
  assert.match(migration, /'city_id', p_city_id/i);
  assert.match(migration, /grant execute on function public\.adventure_world_set_city\(uuid, text\) to authenticated/i);
});


test("all six city houses use separated biome layouts and walkable door approaches inside city bounds",()=>{
  const spawn=getAdventureWorldCitySpawn("demone");
  assert.ok(spawn.z>=ADVENTURE_WORLD_CITY_BOUNDS.minZ&&spawn.z<=ADVENTURE_WORLD_CITY_BOUNDS.maxZ);
  assert.ok(ADVENTURE_WORLD_CITY_BOUNDS.maxZ>ADVENTURE_WORLD_CITY_BOUNDS.legacyMaxZ);
  const renderer=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
  assert.match(renderer,/getAdventureCityHouseLayout\(activeCity\.biome\)/);
  assert.match(renderer,/getAdventureHouseDoorApproach\(x,z\)/);
  assert.match(renderer,/const maxCityZ=cityMode\?ADVENTURE_WORLD_CITY_BOUNDS\.maxZ:ADVENTURE_WORLD_CITY_BOUNDS\.legacyMaxZ/);
  assert.equal(Object.keys(ADVENTURE_CITY_HOUSE_LAYOUTS).length,13);
  for(const city of ADVENTURE_WORLD_CITY_OPTIONS){
    const houses=getAdventureCityHouseLayout(city.biome);
    assert.equal(houses.length,6,city.id+" must keep six houses");
    for(let i=0;i<houses.length;i++){
      const [x,z]=houses[i],door=getAdventureHouseDoorApproach(x,z);
      assert.ok(x>=ADVENTURE_WORLD_CITY_BOUNDS.minX&&x<=ADVENTURE_WORLD_CITY_BOUNDS.maxX,city.id+" house x outside bounds");
      assert.ok(z>=ADVENTURE_WORLD_CITY_BOUNDS.minZ&&door.z<=ADVENTURE_WORLD_CITY_BOUNDS.maxZ,city.id+" house/door outside bounds");
      for(let j=i+1;j<houses.length;j++) assert.ok(Math.hypot(x-houses[j][0],z-houses[j][1])>=10.5,city.id+" houses must remain separated");
    }
  }
  assert.equal(getAdventureCityHouseLayout("forest").length,6,"Lumequieto starter fallback must keep six houses");
});


test("unknown city identifiers safely resolve to Arabnite without mutating the canonical list", () => {
  const before = [...ADVENTURE_WORLD_CITY_IDS];
  assert.equal(normalizeAdventureWorldCityId("not-a-city"), "arabnite");
  assert.equal(getAdventureWorldCity("not-a-city"), null);
  assert.equal(normalizeAdventureWorldCityId("not-a-city"), "arabnite");
  assert.deepEqual(ADVENTURE_WORLD_CITY_IDS, before);
});

test("the canonical 13-city catalogue has no duplicate IDs and keeps the two restricted destinations explicit", () => {
  assert.equal(ADVENTURE_WORLD_CITY_IDS.length, 13);
  assert.equal(new Set(ADVENTURE_WORLD_CITY_IDS).size, 13);
  assert.ok(!ADVENTURE_WORLD_CITY_IDS.includes("lumequieto"));
  assert.ok(ADVENTURE_WORLD_CITY_IDS.includes("arabnite"));
  assert.ok(ADVENTURE_WORLD_CITY_IDS.includes("amargenta"));
});

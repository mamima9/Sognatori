import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { buildCityTeam } from "../src/lib/adventureCampaignData.js";
import { ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";

const campaign=readFileSync(new URL("../src/components/game/AdventureCampaign.jsx",import.meta.url),"utf8");
const world=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
const route=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");

test("all thirteen district faction teams contain exactly four Sognatori",()=>{
 assert.equal(ADVENTURE_WORLD_CITY_OPTIONS.length,13);
 for(const district of ADVENTURE_WORLD_CITY_OPTIONS){
  assert.equal(district.leaderTeam.length,4,district.id+" must have four faction Sognatori");
  assert.equal(buildCityTeam(district.faction,district.id).length,4,district.id+" fallback team must have four Sognatori");
 }
});

test("faction trials use four Sognatori instead of a traditional faction boss",()=>{
 assert.match(campaign,/const expectedCityTeamSize = 4/);
 assert.match(campaign,/PROVA DEI QUATTRO SOGNATORI/);
 assert.match(campaign,/AFFRONTA I QUATTRO SOGNATORI/);
 assert.doesNotMatch(campaign,/PROVA DEL CAPO FAZIONE/);
});

test("the next district portal depends on shared faction victory and updates the shared session",()=>{
 assert.match(world,/defeatedFactionLeaders\.includes\(activeCity\.id\)/);
 assert.match(world,/type:"district-portal"/);
 assert.match(world,/targetCityId:nextDistrict\.id/);
 assert.match(route,/event\.type==="district-portal"/);
 assert.match(route,/worldSession\.setCity\(sessionId,event\.targetCityId\)/);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";

const campaign=readFileSync(new URL("../src/components/game/AdventureCampaign.jsx",import.meta.url),"utf8");
const campaignData=readFileSync(new URL("../src/lib/adventureCampaignData.js",import.meta.url),"utf8");
const cityCatalog=readFileSync(new URL("../src/lib/adventureWorldCities.js",import.meta.url),"utf8");
const world=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
const route=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");

test("all thirteen district faction catalogs define four-member team fallbacks",()=>{
 assert.equal(ADVENTURE_WORLD_CITY_OPTIONS.length,13);
 assert.match(campaignData,/const teamSize = 4/);
 assert.match(campaignData,/ROSTER_AMARGENTA/);
 assert.match(campaignData,/ROSTER_ARABNITE/);
 assert.match(cityCatalog,/const teamSize = 4/);
});

test("faction trials use four Sognatori instead of a traditional faction boss",()=>{
 assert.match(campaign,/const expectedCityTeamSize = 4/);
 assert.match(campaign,/PROVA DEI QUATTRO SOGNATORI/);
 assert.match(campaign,/AFFRONTA I QUATTRO SOGNATORI/);
 assert.doesNotMatch(campaign,/PROVA DEL CAPO FAZIONE/);
});

test("the next district portal depends on shared faction victory and updates the shared session",()=>{
 assert.match(world,/defeatedFactionLeaders\.includes\(ADVENTURE_WORLD_TRUST_GEM_ORDER\[index\]\)/);
 assert.match(world,/type:"district-portal"/);
 assert.match(world,/portalTargets=unlockedDistrictIds\.filter/);
 assert.match(world,/targetCityId/);
 assert.match(world,/ADVENTURE_WORLD_TRUST_GEM_ORDER/);
 assert.match(route,/event\.type==="district-portal"/);
 assert.match(route,/worldSession\.setCity\(sessionId,event\.targetCityId\)/);
 assert.match(route,/unlockedDistrictIds\.includes\(event\.targetCityId\)/);
 assert.match(route,/runSessionAction, unlockedDistrictIds\]\)/);
});

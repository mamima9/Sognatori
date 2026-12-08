import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";

const campaign=readFileSync(new URL("../src/components/game/AdventureCampaign.jsx",import.meta.url),"utf8");
const world=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
const route=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");

test("all thirteen districts are available without faction gem trials",()=>{
 assert.equal(ADVENTURE_WORLD_CITY_OPTIONS.length,13);
 assert.match(world,/portalTargets=ADVENTURE_WORLD_CITY_OPTIONS\.map\(district=>district\.id\)\.filter\(id=>id!==activeCity\.id\)/);
 assert.match(route,/ADVENTURE_WORLD_CITY_OPTIONS\.map\(city=>/);
 assert.doesNotMatch(route,/option key=\{city\.id\} value=\{city\.id\} disabled=/);
 assert.match(route,/worldSession\.setCity\(sessionId, nextCityId\)/);
 assert.doesNotMatch(route,/unlockedDistrictIds|ADVENTURE_WORLD_TRUST_GEM_ORDER|Sfida della Fiducia/);
});

test("rune portals clearly explain free teleport travel between districts",()=>{
 assert.match(world,/name:"Porta delle Rune · "\+targetDistrict\.city/);
 assert.match(world,/teletrasportarti nel distretto "\+targetDistrict\.city/);
 assert.match(world,/tutti i 13 distretti/);
 assert.match(route,/event\.type==="district-portal"/);
 assert.match(route,/worldSession\.setCity\(sessionId,event\.targetCityId\)/);
 assert.doesNotMatch(world,/Per aprire il Bosco|Gemma della Fiducia|sbloccare il portale del distretto successivo/);
});

test("district guides remain friendly NPCs and no longer launch four-Sognatori trials",()=>{
 assert.match(world,/Benvenuto a "\+activeCity\.city/);
 assert.match(world,/isDistrictGuide:true/);
 assert.doesNotMatch(world,/four-sognatori-trial|Quattro Sognatori della fazione ti mettono alla prova/);
 assert.doesNotMatch(campaign,/PROVE DI FAZIONE SUPERATE|PROVA DEI QUATTRO SOGNATORI/);
 assert.match(campaign,/Esplora liberamente ogni territorio/);
});

test("district attractions and dungeon landmarks remain available",()=>{
 assert.match(world,/legacySpecials\.forEach\(\(item,index\)=>addLegacyCitySpecial\(activeCity,item,index\)\)/);
 assert.match(world,/type:"city-special",id:item\.id,name:item\.name,dialogue:item\.dialogue/);
 assert.match(world,/getAdventureCityDungeonBoss\(activeCity\.id\)/);
 assert.match(route,/setAbilityToast\(event\.dialogue\|\|event\.name/);
});

test("legacy faction leader battles are disabled while dungeon encounters remain",()=>{
 const route=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");
 assert.match(route,/if \(event\.type === "boss"\) return/);
 assert.doesNotMatch(route,/if \(event\.type === "boss" && event\.cityId\) \{\s*setChallengerEncounter/);
 assert.match(route,/if\(event\.type==="dungeon-boss"/);
});

test("the four-member dungeon victory grants the district trust gem",()=>{
 const campaign=readFileSync(new URL("../src/components/game/AdventureCampaign.jsx",import.meta.url),"utf8");
 assert.match(campaign,/outcome === "win" && encounter\?\.dungeonBossId/);
 assert.match(campaign,/const districtId = encounter\.cityId/);
 assert.match(campaign,/factionGems = \(old\.factionGems \|\| \[\]\)\.some\(\(gem\) => gem\.leaderId === districtId\)/);
 assert.match(campaign,/onLeaderDefeated\?\.\(districtId\)/);
 assert.match(campaign,/onDungeonBossDefeated\?\.\(encounter\.dungeonBossId\)/);
});

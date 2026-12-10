import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";

const campaign=readFileSync(new URL("../src/components/game/AdventureCampaign.jsx",import.meta.url),"utf8");
const world=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
const route=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");

test("all thirteen districts remain available while the twelve Trust Gems gate faction districts",()=>{
 assert.equal(ADVENTURE_WORLD_CITY_OPTIONS.length,13);
 assert.match(world,/portalTargets=ADVENTURE_WORLD_CITY_OPTIONS\.map\(district=>district\.id\)\.filter\(id=>id!==activeCity\.id\)/);
 assert.match(route,/ADVENTURE_WORLD_TRUST_GEM_ORDER\.map/);
 assert.match(route,/MEDAGLIE DELLA FIDUCIA/);
 assert.doesNotMatch(route,/CAMBIA DISTRETTO|Cambia distretto dal menu Avventura/);
 assert.doesNotMatch(route,/option key=\{city\.id\} value=\{city\.id\} disabled=/);
 assert.match(route,/getAdventureCityDungeonBoss/);
 assert.match(route,/defeatedFactionLeaders\.includes\(requiredGemDistrictId\)/);
 assert.match(route,/ADVENTURE_WORLD_PORTAL_ORDER\.indexOf\(normalizedDistrictId\)/);
 assert.match(route,/completedDungeonRecords\[districtId\] === dungeonBoss\.id/);
 assert.match(route,/isDistrictUnlockedByTrustGems/);
 assert.match(route,/DISTRICT_LOCKED_BY_TRUST_GEM/);
 assert.match(route,/worldSession\.setCity\(sessionId,event\.targetCityId\)/);
});

test("faction portals use the destination district palette without explanatory interaction text",()=>{
 assert.match(world,/FACTION_COLORS\[targetDistrict\.faction\]/);
 assert.match(world,/targetDistrict\.id === "arabnite"[\s\S]*?#F28C28/);
 assert.match(world,/targetDistrict\.id === "amargenta"[\s\S]*?#6F4E37/);
 assert.match(world,/color:portalColor/);
 assert.match(world,/emissive:portalColor/);
 assert.match(world,/targetDistrict\.id\s*===\s*"arabnite"[\s\S]*?Bustine da collezione incastonate/i);
 assert.match(world,/targetDistrict\.id\s*===\s*"amargenta"[\s\S]*?chicchi di caffè incastonati/i);
 assert.match(world,/name:"Portale · "\+targetDistrict\.city/);
 assert.doesNotMatch(world,/name:"Portale · "\+targetDistrict\.city\+" · Fazione "/);
 assert.doesNotMatch(world,/Gemma della Fiducia richiesta/);
 assert.match(route,/event\.type==="district-portal"/);
 assert.match(route,/worldSession\.setCity\(sessionId,event\.targetCityId\)/);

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

test("each Adventure portal displays its faction emblem in a medallion above the gateway",()=>{
 assert.match(world,/Medaglione identificativo: stemma della fazione sopra ogni portale/);
 assert.match(world,/new THREE\.CanvasTexture\(emblemCanvas\)/);
 assert.match(world,/emblemBadge\.position\.set\(portalX,3\.92,-69\.72\)/);
 assert.match(world,/emblemRing\.position\.set\(portalX,3\.92,-69\.74\)/);
 for(const symbol of ["demone","robot","natura","nuvola","umano","luce","dolce","marino","orso","mago","salato","amargenta","arabnite"]){
  assert.ok(world.includes('factionSymbol==="'+symbol+'"')||world.includes('factionSymbol === "'+symbol+'"'),"missing portal emblem: "+symbol);
 }
});

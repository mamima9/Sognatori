import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_IDS,createAdventureWorldCityCatalog,getAdventureWorldCity,normalizeAdventureWorldCityId } from "../src/lib/adventureWorldCities.js";
const catalog=createAdventureWorldCityCatalog();
test("every declared world city has one catalog entry",()=>{assert.deepEqual(catalog.map(c=>c.id),ADVENTURE_WORLD_CITY_IDS);assert.equal(new Set(catalog.map(c=>c.id)).size,catalog.length);});
test("city lookup and normalization safely fall back to Lumequieto",()=>{assert.equal(getAdventureWorldCity(catalog,"amargenta").city,"Amargenta");assert.equal(getAdventureWorldCity(catalog,"bad-city").id,"lumequieto");assert.equal(normalizeAdventureWorldCityId("bad-city"),"lumequieto");});
test("signature cities keep residents and landmarks",()=>{for(const id of ["lumequieto","arabnite","amargenta"]){const c=getAdventureWorldCity(catalog,id);assert.ok(c.npcs.length>=4,id);assert.ok(c.specials.length>=4,id);}});
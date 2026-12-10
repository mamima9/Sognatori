import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_CITY_BOUNDS,ADVENTURE_WORLD_CITY_IDS,createAdventureWorldCityCatalog,getAdventureWorldCity,normalizeAdventureWorldCityId } from "../src/lib/adventureWorldCities.js";
const catalog=createAdventureWorldCityCatalog();
test("every declared world city has one catalog entry",()=>{assert.deepEqual(catalog.map(c=>c.id),ADVENTURE_WORLD_CITY_IDS);assert.equal(new Set(catalog.map(c=>c.id)).size,catalog.length);});
test("city lookup and normalization safely fall back to Arabnite",()=>{assert.equal(getAdventureWorldCity(catalog,"amargenta").city,"Amargenta");assert.equal(getAdventureWorldCity(catalog,"bad-city").id,"arabnite");assert.equal(normalizeAdventureWorldCityId("bad-city"),"arabnite");});
test("signature cities keep residents and landmarks",()=>{for(const id of ["arabnite","amargenta"]){const c=getAdventureWorldCity(catalog,id);assert.ok(c.npcs.length>=4,id);assert.ok(c.specials.length>=4,id);}});

test("district exploration is expanded and bounded by solid faction mountains, not invisible walls",()=>{
  assert.deepEqual(ADVENTURE_WORLD_CITY_BOUNDS,{minX:-38,maxX:38,minZ:-82,maxZ:28,legacyMaxZ:2});
  const scene=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
  assert.match(scene,/for\(let z=-78;z<=25;z\+=5\.2\)/);
  assert.match(scene,/for\(let x=-36;x<=36;x\+=5\.2\)/);
  assert.match(scene,/colliders\.push\(\{type:"rect",x:-36,z,hw:3\.7,hd:3\.15\}/);
  assert.match(scene,/minX:cityMode\?-44:-18,maxX:cityMode\?44:18,minZ:cityMode\?-90:ADVENTURE_WORLD_CITY_BOUNDS\.minZ/);
  assert.match(scene,/ring=24\+\(index%4\)\*3\.2/);
  assert.match(scene,/radius=18\+\(index%3\)\*5\.5/);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";
import { ADVENTURE_WORLD_CITY_IDS, ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";
import { ADVENTURE_CITY_HOUSE_LAYOUTS, getAdventureCityHouseLayout, getAdventureHouseDoorApproach, getAdventureHouseCollisionFootprints } from "../src/lib/adventureHousePlacement.js";

const interior=readFileSync(new URL("../src/components/game/AdventureHouseInterior.jsx",import.meta.url),"utf8");
const route=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");
const renderer=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");

test("all 13 destinations use six faction-biome house entry spots",()=>{
 assert.equal(ADVENTURE_WORLD_CITY_IDS.length,13);
 assert.equal(Object.keys(ADVENTURE_CITY_HOUSE_LAYOUTS).length,13);
 assert.equal(ADVENTURE_WORLD_CITY_OPTIONS.length,13);
 assert.match(renderer,/getAdventureCityHouseLayout\(activeCity\.biome\)/);
 assert.match(renderer,/getAdventureHouseDoorApproach\(x,z\)/);
 assert.match(renderer,/type:\s*["']house["']/);
 for(const city of ADVENTURE_WORLD_CITY_OPTIONS) assert.equal(getAdventureCityHouseLayout(city.biome).length,6,"missing six-house layout "+city.id);
 assert.equal(getAdventureCityHouseLayout("forest").length,6,"Lumequieto starter fallback must keep six houses");
 assert.deepEqual(getAdventureHouseDoorApproach(2,4),{x:2,z:6.85});
});

test("closed house doors have a solid collision footprint while the interaction approach stays outside",()=>{
 const footprints=getAdventureHouseCollisionFootprints(2,4);
 assert.ok(footprints.some(item=>item.type==="rect"&&item.x===2&&item.z===6.02&&item.hw===1.22&&item.hd===.3),"doorway must be physically blocked");
 const approach=getAdventureHouseDoorApproach(2,4);
 assert.ok(approach.z>6.02,"interaction point must remain outside the closed door");
});

test("each of the 13 city factions has its own 3D interior palette",()=>{
 const themes=interior.match(/^\s{1,2}(Natura|Robot|Demone|Nuvola|Umano|Luce|Dolce|Marino|Orso|Mago|Salato|Arabnite|Amargenta):\s*\{/gm)||[];
 assert.equal(themes.length,13);
});

test("all 13 destinations retain a city-specific authored house-book story",()=>{
 const lore=interior.match(/const LORE=\{([\s\S]*?)\n\};/);
 assert.ok(lore,"authored house lore registry must remain present");
 const keys=[...lore[1].matchAll(/^\s{1,2}([a-z]+):\s*\[/gm)].map(m=>m[1]);
 assert.equal(keys.length,13);
 for(const city of ["demone","robot","natura","nuvola","umano","luce","dolce","marino","orso","mago","salato","arabnite","amargenta"]) assert.ok(keys.includes(city),"missing story "+city);
});

test("house interiors use a real Three.js scene with walkable geometry and resident models",()=>{
 assert.match(interior,/import \* as THREE from ["']three["']/);
 assert.match(interior,/new THREE\.PerspectiveCamera/);
 assert.match(interior,/new THREE\.WebGLRenderer/);
 assert.match(interior,/new THREE\.BoxGeometry/);
 assert.match(interior,/createSognatoreRiggedModel\(THREE,residentCharacter/);
 assert.match(interior,/scene\.add\(resident\)/);
 assert.match(interior,/root\.appendChild\(renderer\.domElement\)/);
 assert.doesNotMatch(interior,/canvasRef|drawRoom\(/);
});

test("house interiors are opened from the unified real-time world event",()=>{
 assert.match(route,/import AdventureHouseInterior from ["']@\/components\/game\/AdventureHouseInterior["']/);
 assert.match(route,/event\.type === ["']house["']/);
 assert.match(route,/setHouseInterior\(event\.house\)/);
 assert.match(route,/<AdventureHouseInterior house=\{houseInterior\}/);
});

test("the house protagonist is the same selected character used in the overworld",()=>{
 assert.match(interior,/import \{ createSognatoreRiggedModel \} from ["']@\/lib\/adventureSognatoreRig["']/);
 assert.match(interior,/function AdventureHouseInterior\(\{house,avatarCharacter=null,onExit\}\)/);
 assert.match(interior,/createSognatoreRiggedModel\(THREE,avatarCharacter/);
 assert.match(interior,/playerModel\?\.userData\?\.updateAnimation/);
 assert.match(route,/<AdventureHouseInterior house=\{houseInterior\} avatarCharacter=\{activeCharacter\}/);
});
test("house residents are resolved to the real game roster character before loading their GLB",()=>{
 assert.match(interior,/import \{ ROSTER \} from ["']@\/lib\/sognatoriData["']/);
 assert.match(interior,/normalizeCharacterName\(character\.id\)===residentLookup\|\|normalizeCharacterName\(character\.nome\)===residentLookup/);
 assert.match(interior,/rosterResident\|\|\{id:residentSource\?\.id/);
 assert.match(interior,/replaceWithGLB\(\{character:residentCharacter,targetHeight:1\.82/);
});

test("house residents and the selected player load their registered GLB models with a rigged fallback",()=>{
 assert.match(interior,/import \{ isAdventureGLBCharacter, loadAdventureGLBModel \} from ["']@\/lib\/adventureGLBModels["']/);
 assert.match(interior,/replaceWithGLB\(\{character:residentCharacter,targetHeight:1\.82/);
 assert.match(interior,/replaceWithGLB\(\{character:avatarCharacter\|\|residentCharacter,targetHeight:2\.05/);
 assert.match(interior,/glb\.position\.copy\(fallback\.position\)/);
 assert.match(interior,/playerModel\?\.userData\?\.updateAnimation/);
 assert.match(interior,/resident\?\.userData\?\.updateAnimation/);
});
test("the free-movement status banner is removed from the overworld HUD",()=>{
 assert.doesNotMatch(route,/MOVIMENTO LIBERO · NESSUN TURNO/);
 assert.doesNotMatch(route,/adventure-bottom-status/);
});


test("the house has a single contextual interaction/exit button",()=>{
 assert.equal(interior.split("onClick={()=>host.current?.__interact?.()}").length-1,1);
 assert.match(interior,/near&&<button/);
 assert.match(interior,/near==="exit"\?"ESCI":near==="book"\?"LEGGI":near==="npc"\?"PARLA"/);
 assert.doesNotMatch(interior,/DRAG TO ROTATE THE CAMERA|Joystick to move/);
});


test("house joystick uses the same camera-relative forward and strafe basis at every yaw",()=>{
 const source=readFileSync(new URL("../src/components/game/AdventureHouseInterior.jsx",import.meta.url),"utf8");
 assert.match(source,/getCameraRelativeAdventureVector\(side,-forward,orbit\.yaw\)/);
 for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2,1.17]){
  const forward=getCameraRelativeAdventureVector(0,-1,yaw);
  const backward=getCameraRelativeAdventureVector(0,1,yaw);
  const right=getCameraRelativeAdventureVector(1,0,yaw);
  assert.ok(Math.abs(Math.hypot(forward.x,forward.z)-1)<1e-9);
  assert.ok(Math.abs(forward.x+Math.sin(yaw))<1e-9);
  assert.ok(Math.abs(forward.z+Math.cos(yaw))<1e-9);
  assert.ok(Math.abs(backward.x+forward.x)<1e-9&&Math.abs(backward.z+forward.z)<1e-9);
  assert.ok(Math.abs(right.x-Math.cos(yaw))<1e-9);
  assert.ok(Math.abs(right.z+Math.sin(yaw))<1e-9);
 }
});

test("overworld NPCs and wild Sognatori never fall back to flat 2D artwork planes", () => {
 assert.doesNotMatch(renderer,/fallbackSprite/);
 assert.doesNotMatch(renderer,/const sprite=new THREE\.Mesh\(new THREE\.PlaneGeometry\(1\.55,1\.95\)/);
 assert.match(renderer,/else texture\.dispose\(\)/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { ROSTER_AVVENTURA } from "../src/lib/sognatoriData.js";
import { LEGACY_SOGNATORE_HABITATS, LEGACY_FACTION_LORE_SITES, getLegacySognatoreHabitat } from "../src/lib/legacySognatoreHabitats.js";
import { readFileSync } from "node:fs";

test("legacy habitat mapping references real roster members and 28 authored scenes",()=>{
 const rosterIds=new Set(ROSTER_AVVENTURA.map(item=>item.id));
 const mapped=Object.keys(LEGACY_SOGNATORE_HABITATS);
 assert.equal(mapped.length,32);
 assert.equal(new Set(Object.values(LEGACY_SOGNATORE_HABITATS)).size,29);
 for(const id of mapped) assert.ok(rosterIds.has(id),id+" must remain in the adventure roster");
});

test("each faction keeps its four authored habitat landmarks",()=>{
 assert.equal(Object.keys(LEGACY_FACTION_LORE_SITES).length,11);
 for(const [faction,sites] of Object.entries(LEGACY_FACTION_LORE_SITES)) assert.equal(sites.length,4,faction);
 assert.equal(getLegacySognatoreHabitat("adlimago","Mago",0).loreSite,"ARCHIVIO IMPOSSIBILE");
 assert.equal(getLegacySognatoreHabitat("toasty","Salato",1).loreSite,"VASCA DI CRISTALLO");
 assert.equal(getLegacySognatoreHabitat("bibito","Amaro",0),null);
});

test("wild Sognatore habitats are assembled from 3D meshes, not flat ground decals",()=>{
 const source=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
 assert.match(source,/getLegacySognatoreHabitat\(sognatore\.id,city\?\.faction/);
 assert.match(source,/new THREE\.CylinderGeometry\(1\.35,1\.55/);
 assert.match(source,/new THREE\.OctahedronGeometry\(\.42\+k\*\.12\)/);
 assert.match(source,/habitatLoreSite:habitat\?\.loreSite/);
 assert.doesNotMatch(source,/new THREE\.PlaneGeometry\(5\.8,3\.4\)/);
});

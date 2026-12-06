import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";
test("diagonal movement slides along a wall instead of tunnelling through it",()=>{const r=resolveAdventureWorldMovement(-1,0,2,1,[{type:"rect",x:0,z:0,hw:0.2,hd:2}],{radius:0.2,step:0.02});assert.ok(r.x<=-0.4+1e-9);assert.ok(r.z>0.8);});

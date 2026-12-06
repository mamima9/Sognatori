import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorldPosition } from "../src/lib/adventureWorldSession.js";

test("stability rejects corrupt coordinates before they enter the world",()=>{for(const p of [null,[],{x:NaN,z:0},{x:0,z:Infinity},{x:0,z:0,yaw:NaN}])assert.throws(()=>normalizeWorldPosition(p),TypeError);});
test("stability clamps finite coordinates and wraps yaw",()=>{assert.deepEqual(normalizeWorldPosition({x:12000,z:-12000,y:1200,yaw:Math.PI*3}),{x:10000,y:1000,z:-10000,yaw:-Math.PI});});

import test from "node:test";
import assert from "node:assert/strict";
import { isAdventureWorldPositionBlocked,resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";
test("movement stops before solid circular and rectangular obstacles",()=>{const cs=[{x:1,z:0,r:.5},{type:"rect",x:4,z:0,hw:.5,hd:1}];const a=resolveAdventureWorldMovement(0,0,2,0,cs,{radius:.45});assert.ok(a.x<.1);const b=resolveAdventureWorldMovement(2,0,3,0,cs,{radius:.45});assert.ok(b.x<3.1);});
test("invalid movement samples cannot inject NaN into player position",()=>{assert.deepEqual(resolveAdventureWorldMovement(2,3,NaN,Infinity),{x:2,z:3});assert.deepEqual(resolveAdventureWorldMovement(NaN,NaN,1,1),{x:0,z:0});assert.deepEqual(resolveAdventureWorldMovement(2,3,NaN,Infinity),{x:2,z:3});});
test("invalid collider dimensions are non-blocking",()=>{assert.equal(isAdventureWorldPositionBlocked(0,0,[{x:NaN,z:0,r:4}]),false);});

test("collision solver slides along a wall instead of discarding the full diagonal movement", () => {
  const result = resolveAdventureWorldMovement(0, 0, 2, 2, [
    { type: "rect", x: 0.7, z: 0, hw: 0.2, hd: 3 },
  ], { radius: 0.2, step: 0.05 });
  assert.ok(result.x < 0.31);
  assert.ok(result.z > 1.5);
});

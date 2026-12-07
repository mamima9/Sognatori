import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";

test("swept movement stops at a wall while preserving the unblocked axis", () => {
  const result = resolveAdventureWorldMovement(0,0,2,2,[{type:"rect",x:1,z:0,hw:0.2,hd:2}],{radius:0.2,step:0.05});
  assert.ok(result.x < 0.61);
  assert.ok(result.z > 1.5);
});

test("malformed colliders do not create phantom blockers", () => {
  const result = resolveAdventureWorldMovement(0,0,1,0,[null,{type:"rect",x:NaN,z:0,hw:100,hd:100}]);
  assert.ok(result.x > 0.9);
});
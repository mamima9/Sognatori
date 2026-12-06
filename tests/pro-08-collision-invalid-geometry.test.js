import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement, isAdventureWorldPositionBlocked } from "../src/lib/adventureWorldCollision.js";

test("malformed collision inputs never poison coordinates or report phantom blockers", () => {
  assert.equal(isAdventureWorldPositionBlocked(NaN, 0, []), false);
  assert.equal(isAdventureWorldPositionBlocked(0, 0, null), false);
  const result = resolveAdventureWorldMovement(2,3,1,0,[null,{type:"rect",x:2,z:3,hw:NaN,hd:1}]);
  assert.ok(Number.isFinite(result.x) && Number.isFinite(result.z));
});
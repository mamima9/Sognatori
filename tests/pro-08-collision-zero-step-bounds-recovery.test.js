import test from "node:test";
import assert from "node:assert/strict";
import { resolveAdventureWorldMovement } from "../src/lib/adventureWorldCollision.js";
test("zero-distance collision update restores configured world bounds",()=>{assert.deepEqual(resolveAdventureWorldMovement(99,-99,0,0,[],{minX:-5,maxX:5,minZ:-6,maxZ:6}),{x:5,z:-6});});

import test from "node:test";
import assert from "node:assert/strict";
import { clampAdventureCameraPitch,getAdventureCameraOffset } from "../src/lib/adventureCamera.js";
import { getAdventureCameraDragDelta,isAdventureCameraDrag } from "../src/lib/adventureCameraGesture.js";
test("camera pitch is clamped to a playable range",()=>{assert.equal(clampAdventureCameraPitch(-10),.14);assert.equal(clampAdventureCameraPitch(10),1.18);assert.equal(clampAdventureCameraPitch(NaN),.52);});
test("camera offset remains finite for invalid input",()=>{assert.ok(Object.values(getAdventureCameraOffset(NaN,NaN,NaN)).every(Number.isFinite));});
test("touch gesture distinguishes taps from camera drags",()=>{assert.equal(isAdventureCameraDrag({startX:10,startY:10},{clientX:12,clientY:12}),false);assert.equal(isAdventureCameraDrag({startX:10,startY:10},{clientX:30,clientY:10}),true);assert.deepEqual(getAdventureCameraDragDelta({x:0,y:0},{clientX:10,clientY:10}),{yaw:.08,pitch:-.06});});
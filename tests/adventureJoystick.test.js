import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput,getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";
test("joystick clamps diagonals without changing direction",()=>{const v=getAdventureJoystickInput(100,100,100);assert.ok(Math.abs(Math.hypot(v.x,v.z)-1)<1e-10);assert.ok(Math.abs(v.x-v.z)<1e-10);});
test("invalid pointer samples stop movement on both axes",()=>{assert.deepEqual(getAdventureJoystickInput(NaN,10,100),{x:0,z:0});assert.deepEqual(getCameraRelativeAdventureVector(1,Infinity,0),{x:0,z:0});});
test("camera-relative movement preserves half-stick magnitude",()=>{const v=getCameraRelativeAdventureVector(0,-.5,0);assert.ok(Math.abs(Math.hypot(v.x,v.z)-.5)<1e-10);});
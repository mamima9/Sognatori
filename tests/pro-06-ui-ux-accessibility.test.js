import test from "node:test"; import assert from "node:assert/strict"; import { getAdventureJoystickInput } from "../src/lib/adventureJoystick.js";
test("joystick dead zone suppresses touch jitter and preserves full deflection",()=>{assert.deepEqual(getAdventureJoystickInput(1,1,100),{x:0,z:0});const v=getAdventureJoystickInput(0,-100,100);assert.equal(v.x,0);assert.equal(v.z,-1);});

import { getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";
test("camera-relative movement clamps combined diagonal input to the unit circle",()=>{const v=getCameraRelativeAdventureVector(1,1,0);assert.ok(Math.hypot(v.x,v.z)<=1+1e-12);assert.ok(Math.abs(Math.hypot(v.x,v.z)-1)<1e-12);});

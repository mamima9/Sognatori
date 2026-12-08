import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput, getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";
test("diagonal joystick input stays inside the unit circle",()=>{const v=getAdventureJoystickInput(100,-100,100,0);assert.ok(Math.hypot(v.x,v.z)<=1+Number.EPSILON);assert.ok(v.x>0&&v.z<0);});
test("camera-relative rotation preserves analog magnitude",()=>{const v=getCameraRelativeAdventureVector(0,-0.5,0);assert.ok(Math.abs(Math.hypot(v.x,v.z)-0.5)<1e-10);});

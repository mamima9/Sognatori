import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput, getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

test("joystick deadzone removes drift and preserves partial analog magnitude", () => {
  assert.deepEqual(getAdventureJoystickInput(1,1,100,0.1), {x:0,z:0});
  const partial = getAdventureJoystickInput(25,0,100,0.1);
  assert.ok(partial.x > 0 && partial.x < 0.25);
  assert.equal(partial.z, 0);
});

test("camera-relative movement never exceeds the unit circle", () => {
  const vector = getCameraRelativeAdventureVector(1,1,Math.PI/4);
  assert.ok(Math.hypot(vector.x,vector.z) <= 1.0000001);
});
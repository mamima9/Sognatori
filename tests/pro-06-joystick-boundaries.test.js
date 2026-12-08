import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput, getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

test("joystick deadzone and extreme pointer samples remain finite and bounded", () => {
  for (const sample of [[0,0,100,0],[100000,-100000,100,0],[-100000,100000,100,0],[NaN,20,100,0]]) {
    const v = getAdventureJoystickInput(...sample);
    assert.ok(Number.isFinite(v.x) && Number.isFinite(v.z));
    assert.ok(Math.hypot(v.x,v.z) <= 1.000001);
  }
  const rotated = getCameraRelativeAdventureVector(1,-1,Math.PI/2);
  assert.ok(Number.isFinite(rotated.x) && Number.isFinite(rotated.z));
});
import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput, getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

test("touch joystick rejects partial corrupt samples and clamps diagonal magnitude", () => {
  assert.deepEqual(getAdventureJoystickInput(Number.NaN, 20, 100), { x: 0, z: 0 });
  const diagonal = getAdventureJoystickInput(100, -100, 100, 0);
  assert.ok(Math.hypot(diagonal.x, diagonal.z) <= 1.000001);
  assert.deepEqual(getCameraRelativeAdventureVector(Number.POSITIVE_INFINITY, -1, 0), { x: 0, z: 0 });
});
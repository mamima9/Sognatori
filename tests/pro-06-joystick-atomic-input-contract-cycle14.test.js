import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput, getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

test("a corrupt axis rejects the whole touch sample instead of causing one-axis drift", () => {
  assert.deepEqual(getAdventureJoystickInput(Number.NaN, 20, 40), { x: 0, z: 0 });
  assert.deepEqual(getAdventureJoystickInput(20, Number.POSITIVE_INFINITY, 40), { x: 0, z: 0 });
  assert.deepEqual(getCameraRelativeAdventureVector(0.5, Number.NaN, 0), { x: 0, z: 0 });
});

test("camera-relative analog movement preserves partial magnitude and bounds diagonals", () => {
  const partial = getCameraRelativeAdventureVector(0, -0.5, 0);
  assert.ok(Math.abs(Math.hypot(partial.x, partial.z) - 0.5) < 1e-9);
  const diagonal = getCameraRelativeAdventureVector(1, -1, 0);
  assert.ok(Math.hypot(diagonal.x, diagonal.z) <= 1 + 1e-9);
});
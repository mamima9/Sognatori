import test from "node:test";
import assert from "node:assert/strict";
import { getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

test("camera-relative joystick preserves analog magnitude and clamps diagonals", () => {
  const half = getCameraRelativeAdventureVector(0, -0.5, 0);
  assert.ok(Math.abs(half.z - 0.5) < 1e-9);
  const diagonal = getCameraRelativeAdventureVector(1, -1, 0);
  assert.ok(Math.hypot(diagonal.x, diagonal.z) <= 1 + 1e-9);
});
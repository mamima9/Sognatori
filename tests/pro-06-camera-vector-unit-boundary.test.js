import test from "node:test";
import assert from "node:assert/strict";
import { getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

test("camera-relative joystick output never exceeds the unit circle", () => {
  const result = getCameraRelativeAdventureVector(1, 1, Math.PI / 4);
  assert.ok(Math.hypot(result.x, result.z) <= 1 + Number.EPSILON);
});

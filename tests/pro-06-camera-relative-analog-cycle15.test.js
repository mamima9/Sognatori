import test from "node:test";
import assert from "node:assert/strict";
import { getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

test("camera-relative rotation preserves sub-unit analog magnitude", () => {
  const vector = getCameraRelativeAdventureVector(0.3, -0.4, Math.PI / 2);
  assert.ok(Math.abs(Math.hypot(vector.x, vector.z) - 0.5) < 1e-10);
  assert.ok(Math.abs(vector.x + 0.4) < 1e-10);
  assert.ok(Math.abs(vector.z + 0.3) < 1e-10);
});
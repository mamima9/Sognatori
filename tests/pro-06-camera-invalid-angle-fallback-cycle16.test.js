import test from "node:test";
import assert from "node:assert/strict";
import { getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";
test("invalid camera angles fall back to world-relative movement without NaN", () => {
  assert.deepEqual(getCameraRelativeAdventureVector(0.5, 0, Number.NaN), { x: 0.5, z: 0 });
});
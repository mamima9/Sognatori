import test from "node:test";
import assert from "node:assert/strict";
import { getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

test("invalid camera angle falls back to neutral orientation without losing input", () => {
  assert.deepEqual(
    getCameraRelativeAdventureVector(0.5, -0.5, Number.NaN),
    { x: 0.5, z: -0.5 },
  );
  assert.deepEqual(
    getCameraRelativeAdventureVector(2, 0, Number.POSITIVE_INFINITY),
    { x: 1, z: 0 },
  );
});
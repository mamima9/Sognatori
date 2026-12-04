import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_CAMERA_PITCH_LIMITS, clampAdventureCameraPitch, getAdventureCameraOffset } from "../src/lib/adventureCamera.js";

test("vertical camera pitch is clamped to a playable range", () => {
  assert.equal(clampAdventureCameraPitch(-10), ADVENTURE_CAMERA_PITCH_LIMITS.min);
  assert.equal(clampAdventureCameraPitch(10), ADVENTURE_CAMERA_PITCH_LIMITS.max);
  assert.equal(clampAdventureCameraPitch(Number.NaN), ADVENTURE_CAMERA_PITCH_LIMITS.initial);
});

test("camera orbit offset responds to vertical pitch without changing yaw direction", () => {
  const low = getAdventureCameraOffset(Math.PI / 2, 0.2, 7.5);
  const high = getAdventureCameraOffset(Math.PI / 2, 1, 7.5);
  assert.ok(high.y > low.y);
  assert.ok(high.x < low.x);
  assert.ok(Math.abs(high.z) < 1e-9);
});

test("camera offset stays finite for invalid distance and yaw inputs", () => {
  const offset = getAdventureCameraOffset(Number.NaN, 0.5, -1);
  assert.ok(Object.values(offset).every(Number.isFinite));
  assert.ok(offset.z > 0);
});

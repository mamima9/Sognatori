import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureCameraDragDelta, isAdventureCameraDrag } from "../src/lib/adventureCameraGesture.js";

test("camera drag converts touch deltas into yaw and pitch", () => {
  assert.deepEqual(
    getAdventureCameraDragDelta({ x: 10, y: 20 }, { clientX: 35, clientY: 30 }),
    { yaw: 0.2, pitch: -0.06 },
  );
});

test("camera drag ignores non-finite pointer samples", () => {
  assert.deepEqual(
    getAdventureCameraDragDelta({ x: 10, y: 20 }, { clientX: Number.NaN, clientY: 30 }),
    { yaw: 0, pitch: 0 },
  );
});

test("tap-sized movement is not classified as a camera drag", () => {
  assert.equal(isAdventureCameraDrag({ startX: 10, startY: 10 }, { clientX: 18, clientY: 10 }), false);
  assert.equal(isAdventureCameraDrag({ startX: 10, startY: 10 }, { clientX: 19, clientY: 10 }), true);
});

test("camera drag rejects invalid thresholds", () => {
  assert.equal(isAdventureCameraDrag({ startX: 0, startY: 0 }, { clientX: 20, clientY: 0 }, -1), false);
});

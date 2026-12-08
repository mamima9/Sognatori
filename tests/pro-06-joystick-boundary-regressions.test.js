import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput } from "../src/lib/adventureJoystick.js";

test("extreme and invalid dead-zone values never produce movement outside the unit circle", () => {
  for (const deadZone of [-10, 0, 0.04, 0.25, 10, NaN, Infinity]) {
    const value = getAdventureJoystickInput(1e9, -1e9, 34, deadZone);
    assert.ok(Number.isFinite(value.x) && Number.isFinite(value.z));
    assert.ok(Math.hypot(value.x, value.z) <= 1.0000001);
  }
  assert.deepEqual(getAdventureJoystickInput(20, 20, Infinity), { x: 0, z: 0 });
});

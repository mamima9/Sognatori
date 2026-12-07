import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput } from "../src/lib/adventureJoystick.js";

test("touch dead-zone clamps hostile values and keeps output finite and bounded", () => {
  for (const deadZone of [-10, 0, 0.25, 10, Number.NaN]) {
    const value = getAdventureJoystickInput(12, -9, 20, deadZone);
    assert.ok(Number.isFinite(value.x) && Number.isFinite(value.z));
    assert.ok(Math.hypot(value.x, value.z) <= 1.000001);
  }
  assert.deepEqual(getAdventureJoystickInput(0, 0, 20, 0), { x: 0, z: 0 });
});

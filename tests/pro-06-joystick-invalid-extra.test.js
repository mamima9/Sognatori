import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput } from "../src/lib/adventureJoystick.js";

test("invalid pointer axes reject the entire joystick sample", () => {
  assert.deepEqual(getAdventureJoystickInput(Number.NaN, 20, 100), { x: 0, z: 0 });
  assert.deepEqual(getAdventureJoystickInput(20, Number.POSITIVE_INFINITY, 100), { x: 0, z: 0 });
});

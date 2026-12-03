import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureJoystickInput } from "../src/lib/adventureJoystick.js";

test("joystick dragged upward moves forward like W / ArrowUp", () => {
  const input = getAdventureJoystickInput(0, -34, 34);
  assert.deepEqual(input, { x: 0, z: -1 });
});

test("joystick dragged downward moves backward", () => {
  const input = getAdventureJoystickInput(0, 34, 34);
  assert.deepEqual(input, { x: 0, z: 1 });
});

test("diagonal joystick input is clamped to the unit circle", () => {
  const input = getAdventureJoystickInput(100, -100, 34);
  assert.ok(input.x > 0);
  assert.ok(input.z < 0);
  assert.ok(Math.hypot(input.x, input.z) <= 1.000001);
});

test("neutral or invalid joystick radius never moves the player", () => {
  assert.deepEqual(getAdventureJoystickInput(0, 0, 34), { x: 0, z: 0 });
  assert.deepEqual(getAdventureJoystickInput(10, -10, 0), { x: 0, z: 0 });
});

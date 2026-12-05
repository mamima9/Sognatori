import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getAdventureJoystickInput, getCameraRelativeAdventureVector } from "../src/lib/adventureJoystick.js";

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

test("camera-relative up always moves away from the third-person camera", () => {
  for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.73]) {
    const forward = getCameraRelativeAdventureVector(0, -1, angle);
    const cameraBehind = { x: Math.sin(angle), z: Math.cos(angle) };
    const dot = forward.x * cameraBehind.x + forward.z * cameraBehind.z;
    assert.ok(dot < -0.999999, `forward must oppose camera offset at angle ${angle}`);
  }
});

test("camera-relative left and right remain perpendicular to forward", () => {
  const left = getCameraRelativeAdventureVector(-1, 0, 0.8);
  const forward = getCameraRelativeAdventureVector(0, -1, 0.8);
  assert.ok(Math.abs(left.x * forward.x + left.z * forward.z) < 1e-9);
  assert.ok(Math.abs(Math.hypot(left.x, left.z) - 1) < 1e-9);
});

test("non-finite pointer and camera values fail closed without NaN movement", () => {
  assert.deepEqual(getAdventureJoystickInput(Infinity, NaN, 34), { x: 0, z: 0 });
  assert.deepEqual(getAdventureJoystickInput(Infinity, -12, 34), { x: 0, z: 0 });
  assert.deepEqual(getAdventureJoystickInput(12, NaN, 34), { x: 0, z: 0 });
  assert.deepEqual(getCameraRelativeAdventureVector(Infinity, -1, 0), { x: 0, z: 0 });
  assert.deepEqual(getCameraRelativeAdventureVector(0, -1, NaN), { x: 0, z: -1 });
  assert.deepEqual(getCameraRelativeAdventureVector(0, -1, Infinity), { x: 0, z: -1 });
});

test("camera-relative transform preserves analog magnitude and clamps diagonals", () => {
  const half = getCameraRelativeAdventureVector(0, -0.5, 0.7);
  assert.ok(Math.abs(Math.hypot(half.x, half.z) - 0.5) < 1e-9);
  const diagonal = getCameraRelativeAdventureVector(1, -1, 0.7);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 1) < 1e-9);
});

test("Amargenta uses the shared camera-relative transform for keyboard and touch movement", () => {
  const source = readFileSync(new URL("../src/pages/Amargenta3D.jsx", import.meta.url), "utf8");
  assert.match(source, /import \{ getAdventureJoystickInput, getCameraRelativeAdventureVector \} from "@\/lib\/adventureJoystick"/);
  assert.match(source, /getCameraRelativeAdventureVector\(activeSide,-activeForward,yaw\)/);
  assert.match(source, /desiredMovement\.set\(cameraRelativeInput\.x,0,cameraRelativeInput\.z\)/);
});

test("camera-relative transform preserves forward, backward and normalized diagonals at every yaw", () => {
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 1.17]) {
    const forward = getCameraRelativeAdventureVector(0, -1, yaw);
    const backward = getCameraRelativeAdventureVector(0, 1, yaw);
    const diagonal = getCameraRelativeAdventureVector(1, -1, yaw);
    assert.ok(Math.hypot(forward.x, forward.z) > 0.999999);
    assert.ok(Math.abs(forward.x + Math.sin(yaw)) < 1e-9);
    assert.ok(Math.abs(forward.z + Math.cos(yaw)) < 1e-9);
    assert.ok(Math.abs(backward.x + forward.x) < 1e-9);
    assert.ok(Math.abs(backward.z + forward.z) < 1e-9);
    assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 1) < 1e-9);
  }
});

test("Amargenta touch joystick uses the shared finite-safe radial input helper", () => {
  const source = readFileSync(new URL("../src/pages/Amargenta3D.jsx", import.meta.url), "utf8");
  assert.match(source, /import \{ getAdventureJoystickInput, getCameraRelativeAdventureVector \} from "@\/lib\/adventureJoystick"/);
  assert.equal((source.match(/getAdventureJoystickInput\(e\.clientX/g) || []).length, 2);
  assert.match(source, /const stick=\{x:v\.x,y:v\.z\}/);
});

test("opening any contextual panel releases held touch movement", () => {
  const source = readFileSync(new URL("../src/pages/Amargenta3D.jsx", import.meta.url), "utf8");
  assert.match(source, /controlsLockedRef\.current = Boolean\(menuOpen \|\| dialogue \|\| panel \|\| dungeonBattleOpen \|\| cardDuelOpen\);\s*if \(controlsLockedRef\.current\) \{\s*touchStickRef\.current = \{ x: 0, y: 0 \};\s*setTouchStick\(\{ x: 0, y: 0 \}\);/);
});


test("joystick dead zone response is radial and equal on horizontal and vertical axes", () => {
  const horizontal = getAdventureJoystickInput(10, 0, 100, 0.1);
  const vertical = getAdventureJoystickInput(0, 10, 100, 0.1);
  assert.ok(Math.abs(horizontal.x - vertical.z) < 1e-9);
  assert.equal(horizontal.z, 0);
  assert.equal(vertical.x, 0);
  assert.deepEqual(getAdventureJoystickInput(0, 9, 100, 0.1), { x: 0, z: 0 });
});

test("joystick dead-zone response is monotonic and reaches full input at the rim", () => {
  const low = getAdventureJoystickInput(20, 0, 100, 0.1);
  const mid = getAdventureJoystickInput(50, 0, 100, 0.1);
  const full = getAdventureJoystickInput(100, 0, 100, 0.1);
  assert.ok(low.x > 0);
  assert.ok(mid.x > low.x);
  assert.equal(full.x, 1);
  assert.equal(full.z, 0);
});

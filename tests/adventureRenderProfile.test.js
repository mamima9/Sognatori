import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureRenderProfile } from "../src/lib/adventureRenderProfile.js";

test("constrained mobile devices use low-power WebGL settings", () => {
  const p = getAdventureRenderProfile({ width: 390, devicePixelRatio: 3, hardwareConcurrency: 4, deviceMemory: 4 });
  assert.equal(p.mobile, true);
  assert.equal(p.constrained, true);
  assert.equal(p.pixelRatio, 0.8);
  assert.equal(p.maxFps, 24);
  assert.equal(p.antialias, false);
  assert.equal(p.shadows, false);
  assert.equal(p.powerPreference, "low-power");
});

test("capable mobile devices still prioritize GPU stability", () => {
  const p = getAdventureRenderProfile({ width: 430, devicePixelRatio: 3, hardwareConcurrency: 8, deviceMemory: 8 });
  assert.equal(p.mobile, true);
  assert.equal(p.constrained, false);
  assert.equal(p.pixelRatio, 1);
  assert.equal(p.maxFps, 30);
  assert.equal(p.antialias, false);
  assert.equal(p.shadows, false);
  assert.equal(p.powerPreference, "low-power");
});

test("capable desktop keeps higher visual quality", () => {
  const p = getAdventureRenderProfile({ width: 1440, devicePixelRatio: 2, hardwareConcurrency: 12, deviceMemory: 16 });
  assert.equal(p.mobile, false);
  assert.equal(p.constrained, false);
  assert.equal(p.antialias, true);
  assert.equal(p.shadows, true);
  assert.equal(p.powerPreference, "high-performance");
  assert.equal(p.pixelRatio, 1.85);
});

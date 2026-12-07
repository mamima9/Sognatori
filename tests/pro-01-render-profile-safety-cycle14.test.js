import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureRenderProfile } from "../src/lib/adventureRenderProfile.js";

test("render profile caps pixel ratio and frame rate on constrained mobile devices", () => {
  const profile = getAdventureRenderProfile({ width: 390, devicePixelRatio: 3, hardwareConcurrency: 2, deviceMemory: 2 });
  assert.equal(profile.mobile, true);
  assert.equal(profile.constrained, true);
  assert.equal(profile.pixelRatio, 1);
  assert.equal(profile.maxFps, 30);
  assert.equal(profile.antialias, false);
  assert.ok(profile.shadowMapSize <= 512);
});

test("invalid device metrics fall back to finite desktop defaults", () => {
  const profile = getAdventureRenderProfile({ width: NaN, devicePixelRatio: Infinity, hardwareConcurrency: 0 });
  for (const value of [profile.pixelRatio, profile.shadowMapSize, profile.maxFps]) assert.ok(Number.isFinite(value));
});
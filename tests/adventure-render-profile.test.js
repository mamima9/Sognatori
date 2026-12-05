import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureRenderProfile } from "../src/lib/adventureRenderProfile.js";

test("mobile rendering caps pixel ratio and shadow resolution", () => {
  const profile = getAdventureRenderProfile({
    width: 390,
    devicePixelRatio: 3,
    hardwareConcurrency: 8,
    deviceMemory: 8,
  });
  assert.equal(profile.mobile, true);
  assert.equal(profile.constrained, false);
  assert.equal(profile.pixelRatio, 1.25);
  assert.equal(profile.shadowMapSize, 768);
  assert.equal(profile.antialias, true);
});

test("low-resource devices receive a lighter renderer profile", () => {
  const profile = getAdventureRenderProfile({
    width: 390,
    devicePixelRatio: 3,
    hardwareConcurrency: 4,
    deviceMemory: 4,
  });
  assert.equal(profile.constrained, true);
  assert.equal(profile.pixelRatio, 1);
  assert.equal(profile.shadowMapSize, 512);
  assert.equal(profile.antialias, false);
});

test("desktop keeps higher quality while bounding high-DPI rendering", () => {
  const profile = getAdventureRenderProfile({
    width: 1440,
    devicePixelRatio: 2.5,
    hardwareConcurrency: 12,
    deviceMemory: 16,
  });
  assert.equal(profile.mobile, false);
  assert.equal(profile.pixelRatio, 1.6);
  assert.equal(profile.shadowMapSize, 1536);
  assert.equal(profile.antialias, true);
});

test("missing and invalid device hints fall back to a safe standard profile", () => {
  const profile = getAdventureRenderProfile({
    width: "invalid",
    devicePixelRatio: 0,
    hardwareConcurrency: undefined,
    deviceMemory: undefined,
  });
  assert.equal(profile.mobile, false);
  assert.equal(profile.constrained, false);
  assert.equal(profile.pixelRatio, 1);
  assert.equal(profile.shadowMapSize, 1536);
});

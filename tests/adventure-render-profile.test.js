import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { getAdventureRenderProfile } from "../src/lib/adventureRenderProfile.js";

test("mobile rendering uses a low-power profile without shadow maps", () => {
  const profile = getAdventureRenderProfile({
    width: 390, devicePixelRatio: 3, hardwareConcurrency: 8, deviceMemory: 8,
  });
  assert.equal(profile.mobile, true);
  assert.equal(profile.constrained, false);
  assert.equal(profile.pixelRatio, 1);
  assert.equal(profile.shadowMapSize, 256);
  assert.equal(profile.shadows, false);
  assert.equal(profile.antialias, false);
  assert.equal(profile.maxFps, 30);
  assert.equal(profile.powerPreference, "low-power");
});

test("low-resource devices use the most conservative mobile renderer profile", () => {
  const profile = getAdventureRenderProfile({
    width: 390, devicePixelRatio: 3, hardwareConcurrency: 4, deviceMemory: 4,
  });
  assert.equal(profile.constrained, true);
  assert.equal(profile.pixelRatio, 0.8);
  assert.equal(profile.shadowMapSize, 256);
  assert.equal(profile.shadows, false);
  assert.equal(profile.antialias, false);
  assert.equal(profile.maxFps, 24);
  assert.equal(profile.powerPreference, "low-power");
});

test("desktop keeps higher quality while bounding high-DPI rendering", () => {
  const profile = getAdventureRenderProfile({
    width: 1440, devicePixelRatio: 2.5, hardwareConcurrency: 12, deviceMemory: 16,
  });
  assert.equal(profile.mobile, false);
  assert.equal(profile.pixelRatio, 1.85);
  assert.equal(profile.shadowMapSize, 1536);
  assert.equal(profile.shadows, true);
  assert.equal(profile.antialias, true);
  assert.equal(profile.maxFps, 60);
  assert.equal(profile.powerPreference, "high-performance");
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

test("overworld and house scenes use adaptive rendering, resize observation and WebGL recovery", async () => {
  const [overworld, house] = await Promise.all([
    readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/game/AdventureHouseInterior.jsx", import.meta.url), "utf8"),
  ]);
  for (const [name, source] of [["overworld", overworld], ["house", house]]) {
    assert.match(source, /getAdventureRenderProfile/);
    assert.match(source, /new ResizeObserver\(resize\)/);
    assert.match(source, /webglcontextlost/);
    assert.match(source, /webglcontextrestored/);
    assert.match(source, /resizeObserver\?\.disconnect\(\)/);
  }
});

test("overworld disables mobile shadow maps while desktop and house shadows remain adaptive", async () => {
  const [overworld, house] = await Promise.all([
    readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/game/AdventureHouseInterior.jsx", import.meta.url), "utf8"),
  ]);
  assert.match(overworld, /renderer\.shadowMap\.enabled=renderProfile\.shadows/);
  assert.match(overworld, /sun\.castShadow=renderProfile\.shadows/);
  assert.match(house, /renderer\.shadowMap\.enabled=!renderProfile\.constrained/);
  assert.match(house, /lamp\.castShadow=!renderProfile\.constrained/);
  assert.match(house, /sun\.castShadow=!renderProfile\.constrained/);
});

test("overworld and house render loops respect the adaptive frame-rate budget", async () => {
  const [overworld, house] = await Promise.all([
    readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/game/AdventureHouseInterior.jsx", import.meta.url), "utf8"),
  ]);
  assert.match(overworld, /t-lastFrame<1000\/renderProfile\.maxFps/);
  assert.match(house, /now\s*-\s*lastFrame\s*<\s*1000\s*\/\s*renderProfile\.maxFps/);
});

test("ArcadeWorld uses the shared adaptive quality and frame-rate profile", async () => {
  const arcade = await readFile(new URL("../src/components/game/ArcadeWorld.jsx", import.meta.url), "utf8");
  assert.match(arcade, /getAdventureRenderProfile/);
  assert.match(arcade, /renderer\.setPixelRatio\(renderProfile\.pixelRatio\)/);
  assert.match(arcade, /now\s*-\s*lastFrame\s*<\s*1000\s*\/\s*renderProfile\.maxFps/);
  assert.match(arcade, /renderProfile\s*=\s*getAdventureRenderProfile/);
});

test("Amargenta and Arabnite share adaptive device quality and frame pacing", async () => {
  const amargenta = await readFile(new URL("../src/pages/Amargenta3D.jsx", import.meta.url), "utf8");
  assert.match(amargenta, /getAdventureRenderProfile/);
  assert.match(amargenta, /renderer\.setPixelRatio\(renderProfile\.pixelRatio\)/);
  assert.match(amargenta, /now-lastFrame<1000\/renderProfile\.maxFps/);
  assert.match(amargenta, /renderer\.setPixelRatio\(nextProfile\.pixelRatio\)/);
});

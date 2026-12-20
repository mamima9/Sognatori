import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const world = readFileSync(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");

test("city civic districts render a distinct physical signature for every authored biome", () => {
  const section = world.split("function addCityDistrictSignature(activeCity){")[1]?.split("\n  function buildCityWorld")[0] || "";
  assert.ok(section.length > 1000, "district signature builder must contain real Three.js geometry");
  for (const biome of ["cloud","lava","circuit","forest","ocean","desert","candy","mountain","crystal","arcane","sun","coffee"]) {
    assert.ok(section.includes('biome==="' + biome + '"'), "missing district signature for " + biome);
  }
  assert.match(section, /new THREE\.Mesh\(/);
  assert.match(world, /addCityLandmark\(activeCity\);\s*addCityDistrictSignature\(activeCity\);/);
});

test("district landmarks stay outside the central avenue and do not add blocking colliders", () => {
  const section = world.split("function addCityDistrictSignature(activeCity){")[1]?.split("\n  function buildCityWorld")[0] || "";
  assert.match(section, /\[-11\.2,-8\].*\[11\.2,-8\].*\[-11\.2,-22\].*\[11\.2,-22\]/s);
  assert.doesNotMatch(section, /colliders\.push|interactables\.push/);
});

test("city signature props inherit the current faction accent and shared stone palette", () => {
  const section = world.split("function addCityDistrictSignature(activeCity){")[1]?.split("\n  function buildCityWorld")[0] || "";
  assert.match(section, /mat\(activeCity\.accent\)/);
  assert.match(section, /mat\("#e9c477"\)/);
  assert.match(section, /mat\("#4a4038"\)/);
});

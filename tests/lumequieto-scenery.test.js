import assert from "node:assert/strict";
import test from "node:test";

import { createLumequietoScenery } from "../src/lib/lumequietoScenery.js";

test("Lumequieto scenery is deterministic for the same biome and density", () => {
  assert.deepEqual(createLumequietoScenery(0), createLumequietoScenery(0));
  assert.deepEqual(
    createLumequietoScenery(1, { density: 0.5 }),
    createLumequietoScenery(1, { density: 0.5 }),
  );
});

test("plaza decorations stay in bounds and clear the main path and gate", () => {
  const scenery = createLumequietoScenery(0);
  for (const group of Object.values(scenery)) {
    assert.ok(group.length > 0);
    for (const item of group) {
      assert.ok(item.x >= -22 && item.x <= 22);
      assert.ok(item.z >= -44 && item.z <= -2);
      assert.ok(Math.abs(item.x) >= 4.7);
      assert.ok(Math.hypot(item.x, item.z + 32) >= 5.2);
    }
  }
});

test("forest scatter avoids the stream, bridge corridor and gate", () => {
  const scenery = createLumequietoScenery(1);
  for (const group of Object.values(scenery)) {
    assert.ok(group.length > 0);
    for (const item of group) {
      assert.ok(item.x >= -22 && item.x <= 22);
      assert.ok(item.z >= -44 && item.z <= -2);
      assert.ok(Math.abs(item.x) >= 4.7);
      assert.ok(Math.hypot(item.x, item.z + 32) >= 5.2);
      if (item.z < -7 && item.z > -34) assert.ok(Math.abs(item.x - 7) >= 3.1);
    }
  }
});

test("archive scatter stays clear of the central traversal corridor", () => {
  const scenery = createLumequietoScenery(2);
  for (const group of Object.values(scenery)) {
    assert.ok(group.length > 0);
    assert.ok(group.every((item) => Math.abs(item.x) >= 5.4));
  }
});

test("mobile density reduces instance counts while preserving valid placements", () => {
  const desktop = createLumequietoScenery(1);
  const mobile = createLumequietoScenery(1, { density: 0.45 });
  for (const key of ["grass", "flowers", "stones"]) {
    assert.ok(mobile[key].length <= desktop[key].length);
    assert.ok(mobile[key].length > 0);
  }
  assert.equal(createLumequietoScenery(1, { density: 0 }).grass.length, 0);
});

test("the seal arena does not receive forest or plaza scatter", () => {
  assert.deepEqual(createLumequietoScenery(3), {
    grass: [],
    flowers: [],
    stones: [],
  });
});

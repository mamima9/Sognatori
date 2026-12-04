import test from "node:test";
import assert from "node:assert/strict";
import {
  sampleSognatoreVoxelPixels,
  getSognatoreAlphaBounds,
  removeBorderConnectedBackground,
  getSognatoreSilhouetteContours,
  getSognatoreModelQuality,
} from "../src/lib/adventureSognatore3D.js";
import { ROSTER, getSognatoreNumero } from "../src/lib/sognatoriData.js";

test("artwork pixel sampling preserves source colors and alpha", () => {
  const data = new Uint8ClampedArray([255,0,0,255,0,255,0,0,0,0,255,128,12,24,36,20]);
  const pixels = sampleSognatoreVoxelPixels({ data }, 2, 2);
  assert.equal(pixels.length, 2);
  assert.deepEqual(pixels[0], { x: 0, y: 0, r: 1, g: 0, b: 0, alpha: 1 });
  assert.equal(pixels[1].y, 1);
  assert.equal(pixels[1].b, 1);
});

test("artwork sampling safely rejects missing or transparent pixels", () => {
  assert.deepEqual(sampleSognatoreVoxelPixels(null, 2, 2), []);
  assert.deepEqual(sampleSognatoreVoxelPixels({ data: new Uint8ClampedArray(16) }, 2, 2), []);
});

test("silhouette bounds exclude transparent padding", () => {
  const data = new Uint8ClampedArray(5 * 4 * 4);
  data[(1 * 5 + 2) * 4 + 3] = 255;
  data[(2 * 5 + 3) * 4 + 3] = 255;
  assert.deepEqual(getSognatoreAlphaBounds({ data }, 5, 4), { x: 2, y: 1, width: 2, height: 2 });
  assert.equal(getSognatoreAlphaBounds(null, 5, 4), null);
});

test("uniform black background connected to the border is made transparent without erasing enclosed black details", () => {
  const width = 5, height = 5, data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) { data[i * 4] = 0; data[i * 4 + 1] = 0; data[i * 4 + 2] = 0; data[i * 4 + 3] = 255; }
  for (let y = 1; y <= 3; y += 1) for (let x = 1; x <= 3; x += 1) {
    const i = (y * width + x) * 4;
    data[i] = 240; data[i + 1] = 40; data[i + 2] = 20;
  }
  const center = (2 * width + 2) * 4;
  data[center] = 0; data[center + 1] = 0; data[center + 2] = 0;
  const redDetail = (1 * width + 1) * 4;
  const cleaned = removeBorderConnectedBackground({ data }, width, height);
  assert.equal(cleaned[3], 0);
  assert.equal(cleaned[redDetail + 3], 255);
  assert.equal(cleaned[center + 3], 255);
});

test("silhouette tracing returns a closed outer contour for one connected pixel", () => {
  const data = new Uint8ClampedArray(3 * 3 * 4);
  data[(1 * 3 + 1) * 4 + 3] = 255;
  const contours = getSognatoreSilhouetteContours({ data }, 3, 3);
  assert.equal(contours.length, 1);
  assert.equal(contours[0].length, 4);
});

test("silhouette tracing preserves disconnected accessories as separate contours", () => {
  const data = new Uint8ClampedArray(5 * 3 * 4);
  data[(1 * 5 + 1) * 4 + 3] = 255;
  data[(1 * 5 + 3) * 4 + 3] = 255;
  assert.equal(getSognatoreSilhouetteContours({ data }, 5, 3).length, 2);
});

test("mobile and desktop extruded-model profiles stay lightweight", () => {
  assert.deepEqual(getSognatoreModelQuality(390), { width: 32, height: 40, depth: 0.18 });
  assert.deepEqual(getSognatoreModelQuality(1440), { width: 48, height: 60, depth: 0.22 });
  assert.deepEqual(getSognatoreModelQuality(undefined), { width: 48, height: 60, depth: 0.22 });
});

test("all 64 official Sognatori retain unique identities, serial numbers and artwork sources", () => {
  assert.equal(ROSTER.length, 64);
  assert.equal(new Set(ROSTER.map((entry) => entry.id)).size, 64);
  assert.equal(new Set(ROSTER.map((entry, index) => getSognatoreNumero(entry, index))).size, 64);
  assert.ok(ROSTER.every((entry) => typeof entry.img === "string" && entry.img.startsWith("/images/")));
});

test("the legacy silhouette utility remains isolated from the live articulated adventure rig", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /createSognatoreRiggedModel/);
  assert.doesNotMatch(source, /createSognatoreExtrudedModel/);
  assert.doesNotMatch(source, /new THREE\\.InstancedMesh/);
});

test("all player and wild Sognatore paths use the articulated rig builder", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /createSognatoreRiggedModel\\(THREE,texture\\.image/);
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /createSognatoreExtrudedModel\(THREE,texture\.image/);
  assert.match(source, /createSognatoreRiggedModel\(THREE,avatarCharacter/);
  assert.match(source, /entry\.model=model;entry\.group\.add\(model\)/);
  assert.match(source, /disposeAdventureModel\(entry\.model\)/);
});

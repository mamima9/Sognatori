import test from "node:test";
import assert from "node:assert/strict";
import { sampleSognatoreVoxelPixels, getSognatoreAlphaBounds, getSognatoreVoxelQuality } from "../src/lib/adventureSognatore3D.js";
import { ROSTER, getSognatoreNumero } from "../src/lib/sognatoriData.js";

test("voxel sampling preserves opaque artwork pixels and their colors", () => {
  const data = new Uint8ClampedArray([
    255, 0, 0, 255,
    0, 255, 0, 0,
    0, 0, 255, 128,
    12, 24, 36, 20,
  ]);
  const pixels = sampleSognatoreVoxelPixels({ data }, 2, 2);
  assert.equal(pixels.length, 2);
  assert.deepEqual(pixels[0], { x: 0, y: 0, r: 1, g: 0, b: 0, alpha: 1 });
  assert.equal(pixels[1].x, 0);
  assert.equal(pixels[1].y, 1);
  assert.equal(pixels[1].b, 1);
});

test("voxel sampling returns an empty model for transparent or missing art", () => {
  assert.deepEqual(sampleSognatoreVoxelPixels(null, 2, 2), []);
  assert.deepEqual(sampleSognatoreVoxelPixels({ data: new Uint8ClampedArray(16) }, 2, 2), []);
});

test("voxel sampling rejects faint antialias pixels below the alpha threshold", () => {
  const data = new Uint8ClampedArray([10, 20, 30, 47, 10, 20, 30, 48]);
  const pixels = sampleSognatoreVoxelPixels({ data }, 2, 1);
  assert.equal(pixels.length, 1);
  assert.equal(pixels[0].x, 1);
});

test("voxel sampling keeps deterministic top-to-bottom source coordinates", () => {
  const data = new Uint8ClampedArray([1, 2, 3, 255, 4, 5, 6, 255]);
  const pixels = sampleSognatoreVoxelPixels({ data }, 1, 2);
  assert.deepEqual(pixels.map(({ x, y }) => [x, y]), [[0, 0], [0, 1]]);
});

test("remote multiplayer avatars are converted to volumetric Sognatori models", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /entry\.voxel=voxel;entry\.group\.add\(voxel\);entry\.plane\.visible=false/);
  assert.match(source, /entry\.group\.rotation\.y=cameraAngle-\(Number\(p\.position\?\.yaw\)\|\|0\)/);
});

test("remote avatar artwork keeps a sprite fallback when voxel conversion fails", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /else\{entry\.plane\.material\.map\?\.dispose\(\);entry\.plane\.material\.map=texture;entry\.plane\.material\.needsUpdate=true;entry\.plane\.visible=true\}/);
});

test("remote voxel meshes are disposed when players leave the shared city", async () => {
  const { readFile } = await import("node:fs/promises");
  const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
  assert.match(source, /entry\.voxel\?\.traverse\(node=>\{if\(node\.isInstancedMesh\)\{node\.geometry\.dispose\(\);node\.material\.dispose\(\)\}\}\)/);
});

test("visible silhouette bounds exclude transparent artwork padding", () => {
  const data = new Uint8ClampedArray(5 * 4 * 4);
  data[(1 * 5 + 2) * 4 + 3] = 255;
  data[(2 * 5 + 3) * 4 + 3] = 255;
  assert.deepEqual(getSognatoreAlphaBounds({ data }, 5, 4), {
    x: 2, y: 1, width: 2, height: 2,
  });
});

test("silhouette bounds safely reject fully transparent or missing artwork", () => {
  assert.equal(getSognatoreAlphaBounds(null, 5, 4), null);
  assert.equal(getSognatoreAlphaBounds({ data: new Uint8ClampedArray(5 * 4 * 4) }, 5, 4), null);
});

test("mobile voxel profile keeps model sampling lightweight", () => {
  assert.deepEqual(getSognatoreVoxelQuality(390), { width: 28, height: 36, depth: 0.42 });
});

test("desktop voxel profile increases silhouette detail without changing model depth", () => {
  assert.deepEqual(getSognatoreVoxelQuality(1440), { width: 36, height: 46, depth: 0.42 });
});

test("unknown viewport uses the conservative desktop-safe profile", () => {
  assert.deepEqual(getSognatoreVoxelQuality(undefined), { width: 36, height: 46, depth: 0.42 });
});


test("the 64-character roster is mapped to unique card numbers and reports missing artwork honestly", () => {
  assert.equal(ROSTER.length, 64);
  assert.equal(new Set(ROSTER.map((entry) => entry.id)).size, 64);
  assert.equal(new Set(ROSTER.map((entry, index) => getSognatoreNumero(entry, index))).size, 64);
  const withArtwork = ROSTER.filter((entry) => typeof entry.img === "string" && entry.img.startsWith("/images/"));
  const missingArtwork = ROSTER.filter((entry) => !entry.img).map((entry) => entry.id).sort();
  assert.equal(withArtwork.length, 61);
  assert.deepEqual(missingArtwork, ["belligonghi-umami", "cardinero", "flame"]);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");
const awaitlessRead = async (path) => readFile(new URL(path, import.meta.url), "utf8");

test("unified 3D adventure imports the shared volumetric Sognatore builder", () => {
  assert.match(source, /import \{ createSognatoreVoxelModel, getSognatoreVoxelQuality \} from ["']@\/lib\/adventureSognatore3D["']/);
});

test("wild Sognatori use volumetric models and retain a sprite fallback", () => {
  assert.match(source, /createSognatoreVoxelModel\(THREE,texture\.image/);
  assert.match(source, /if\(voxelModel\)\{group\.add\(voxelModel\)/);
  assert.match(source, /else\{material\.map=texture;material\.needsUpdate=true;\}/);
});

test("wild volumetric models billboard toward the rotating third-person camera", () => {
  assert.match(source, /voxelBillboards\.forEach\(\(\{group,phase\}\)=>\{group\.rotation\.y=cameraAngle/);
});

test("the selected player avatar also uses the volumetric model builder", () => {
  assert.match(source, /voxelModel=createSognatoreVoxelModel\(THREE,image/);
  assert.match(source, /plane\.parent\.add\(voxelModel\)/);
});

test("adaptive voxel quality keeps a lighter touch profile and a denser desktop profile", async () => {
  const builder = await awaitlessRead("../src/lib/adventureSognatore3D.js");
  assert.match(builder, /width: 28, height: 36, depth: 0\.42/);
  assert.match(builder, /width: 36, height: 46, depth: 0\.42/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");

test("unified adventure imports the extruded Sognatore model builder", () => {
  assert.match(source, /createSognatoreExtrudedModel, getSognatoreModelQuality/);
});

test("wild and selected Sognatori use extruded silhouette models with sprite fallback", () => {
  assert.match(source, /createSognatoreExtrudedModel\(THREE,texture\.image/);
  assert.match(source, /createSognatoreExtrudedModel\(THREE,image/);
  assert.match(source, /else\{material\.map=texture;material\.needsUpdate=true;\}/);
});

test("remote players receive and dispose their extruded Sognatore models", () => {
  assert.match(source, /entry\.model=model;entry\.group\.add\(model\)/);
  assert.match(source, /disposeAdventureModel\(entry\.model\)/);
  assert.match(source, /entry\.group\.rotation\.y=cameraAngle-/);
});

test("the obsolete action button is removed while tapping the world still interacts", () => {\n  assert.doesNotMatch(source, /E · INTERAGISCI/);\n  assert.match(source, /if\\(wasTap\\)mount\\.current\\?\\.__interact\\?\\.\\(\\)/);\n});\n\ntest("the scene does not create black voxel InstancedMesh characters", () => {
  assert.doesNotMatch(source, /createSognatoreVoxelModel/);
  assert.doesNotMatch(source, /isInstancedMesh/);
});

test("vertical camera pitch is clamped and can be changed by drag and on-screen controls", () => {
  assert.match(source, /cameraPitch=\.52/);
  assert.match(source, /__setCamera=\(deltaYaw,deltaPitch=0\)/);
  assert.match(source, /dy\*\.006/);
  assert.match(source, /aria-label="Inclina la telecamera verso l'alto"/);
  assert.match(source, /aria-label="Inclina la telecamera verso il basso"/);
});

test("the camera orbit uses the shared pitch helper to change its vertical position", () => {
  assert.match(source, /getAdventureCameraOffset\(cameraAngle,cameraPitch,cameraDistance\)/);
});

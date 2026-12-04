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

test("the obsolete action button is removed and touch drag adjusts the camera", () => {
  assert.doesNotMatch(source, /E · INTERAGISCI/);
  assert.match(source, /const camStart=ev=>/);
  assert.match(source, /const camMove=ev=>/);
  assert.match(source, /mount\.current\?\.__setCamera\?\.\(delta\.yaw,delta\.pitch\)/);
});

test("the scene does not create black voxel InstancedMesh characters", () => {
  assert.doesNotMatch(source, /createSognatoreVoxelModel/);
  assert.doesNotMatch(source, /isInstancedMesh/);
});

test("contextual interact button appears only for a nearby visible interactable and CAM buttons are gone", () => {
  assert.match(source, /find\(o=>o\.distance<4\.2\)/);
  assert.match(source, /nearbyInteractable&&<button/);
  assert.match(source, /onClick=\{\(\)=>mount\.current\?\.__interact\?\.\(\)\}/);
  assert.doesNotMatch(source, />CAM</);
  assert.match(source, /isAdventureCameraDrag\(camDrag\.current,ev\)/);
  assert.match(source, /onPointerMove=\{camMove\}/);
});

test("vertical camera pitch is clamped and touch dragging controls the camera without CAM buttons", () => {
  assert.match(source, /cameraPitch=\.52/);
  assert.match(source, /__setCamera=\(deltaYaw,deltaPitch=0\)/);
  assert.match(source, /onPointerMove=\{camMove\}/);
  assert.match(source, /mount\.current\?\.__setCamera\?\.\(delta\.yaw,delta\.pitch\)/);
  assert.match(source, /isAdventureCameraDrag\(camDrag\.current,ev\)/);
  assert.doesNotMatch(source, /aria-label=.*telecamera/);
});

test("the camera orbit uses the shared pitch helper to change its vertical position", () => {
  assert.match(source, /getAdventureCameraOffset\(cameraAngle,cameraPitch,cameraDistance\)/);
});

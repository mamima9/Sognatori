import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");

test("wild volumetric Sognatori receive deterministic, subtle idle motion", () => {
  assert.match(source, /voxelBillboards\.push\(\{group,phase:index\*\.73\}\)/);
  assert.match(source, /group\.position\.y=\.045\+Math\.sin\(t\*\.002\+phase\)\*\.045/);
});

test("selected volumetric avatar follows the same body bob as its movement rig", () => {
  assert.match(source, /characterVoxelRef\.current\.position\.y=rig\.position\.y/);
  assert.match(source, /characterVoxelRef\.current=voxelModel/);
});

test("selected voxel model reference is cleared when its model is disposed", () => {
  assert.match(source, /if\(characterVoxelRef\.current===voxelModel\)characterVoxelRef\.current=null/);
});

test("remote volumetric avatars receive deterministic idle and movement bob without changing synced root position", () => {
  assert.match(source, /phase:\[\.\.\.String\(id\)\]\.reduce/);
  assert.match(source, /entry\.moving=entry\.lastX!==null/);
  assert.match(source, /if\(entry\.voxel\)entry\.voxel\.position\.y=Math\.sin/);
});

test("remote voxel geometry and material are disposed both on departure and scene teardown", () => {
  assert.equal((source.match(/entry\.voxel\?\.traverse\(node=>\{if\(node\.isInstancedMesh\)\{node\.geometry\.dispose\(\);node\.material\.dispose\(\)\}\}\)/g)||[]).length,2);
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");

test("wild rigged Sognatori receive deterministic idle animation", () => {
  assert.match(source, /modelBillboards\.push\(\{group,phase:index\*\.73,model:sognatoreModel\}\)/);
  assert.match(source, /model\?\.userData\?\.updateAnimation\?\.\(t\/1000,false\)/);
  assert.match(source, /group\.position\.y=\.045\+Math\.sin\(t\*\.002\+phase\)\*\.045/);
});

test("selected articulated avatar follows the movement rig bob", () => {
  assert.match(source, /characterModelRef\.current\.position\.y=rig\.position\.y/);
  assert.match(source, /characterModelRef\.current=sognatoreModel/);
});

test("selected model reference is cleared after disposal", () => {
  assert.match(source, /if\(characterModelRef\.current===sognatoreModel\)characterModelRef\.current=null/);
});

test("remote articulated avatars animate idle and movement without changing synced root position", () => {
  assert.match(source, /phase:\[\.\.\.String\(id\)\]\.reduce/);
  assert.match(source, /entry\.moving=entry\.lastX!==null/);
  assert.match(source, /if\(entry\.model\)\{entry\.model\.position\.y=Math\.sin/);
  assert.match(source, /entry\.model\.userData\?\.updateAnimation\?\.\(t\/1000,entry\.moving\)/);
});

test("remote model geometry and materials are disposed on departure and scene teardown", () => {
  assert.equal((source.match(/disposeAdventureModel\(entry\.model\)/g)||[]).length, 3);
});

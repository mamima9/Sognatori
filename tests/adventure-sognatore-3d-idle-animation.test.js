import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");

test("wild extruded Sognatori receive deterministic subtle idle motion", () => {
  assert.match(source, /modelBillboards\.push\(\{group,phase:index\*\.73\}\)/);
  assert.match(source, /group\.position\.y=\.045\+Math\.sin\(t\*\.002\+phase\)\*\.045/);
});

test("selected extruded avatar follows the movement rig bob", () => {
  assert.match(source, /characterModelRef\.current\.position\.y=rig\.position\.y/);
  assert.match(source, /characterModelRef\.current=sognatoreModel/);
});

test("selected model reference is cleared after disposal", () => {
  assert.match(source, /if\(characterModelRef\.current===sognatoreModel\)characterModelRef\.current=null/);
});

test("remote extruded avatars receive idle and movement bob without changing synced root position", () => {
  assert.match(source, /phase:\[\.\.\.String\(id\)\]\.reduce/);
  assert.match(source, /entry\.moving=entry\.lastX!==null/);
  assert.match(source, /if\(entry\.model\)entry\.model\.position\.y=Math\.sin/);
});

test("remote model geometry and materials are disposed on departure and scene teardown", () => {
  assert.equal((source.match(/disposeAdventureModel\(entry\.model\)/g)||[]).length, 2);
});

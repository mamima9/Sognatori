import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");

test("wild rigged Sognatori receive deterministic individual autonomous behaviors", () => {
  assert.match(source, /modelBillboards\\.push\\(\\{group,phase:index\\*\\.73,model:sognatoreModel,homeX:x,homeZ:z,behavior:/);
  assert.match(source, /if\\(\\["piocino","nina","dragociocco","fierononno","pepe"\\]\\.includes\\(id\\)\\)return "fly"/);
  assert.match(source, /if\\(\\["talpitrippa","fourmori"\\]\\.includes\\(id\\)\\)return "dig"/);
  assert.match(source, /if\\(\\["moci-moci","pequeno","cenere"\\]\\.includes\\(id\\)\\)return "hop"/);
  assert.match(source, /case "fly":bob=\\.42/);
  assert.match(source, /case "dig":bob=\\.035/);
  assert.match(source, /case "hop":bob=Math\\.pow/);
  assert.match(source, /case "stalk":ox=Math\\.sin/);
  assert.match(source, /case "spin":yaw=seconds\\*1\\.35/);
  assert.match(source, /case "sway":yaw=Math\\.sin/);
  assert.match(source, /case "patrol":ox=Math\\.sin/);
  assert.match(source, /nearPlayer=Math\\.hypot\\(avatar\\.position\\.x-homeX,avatar\\.position\\.z-homeZ\\)<5/);
  assert.match(source, /model\\?\\.userData\\?\\.updateAnimation\\?\\.\\(seconds,moving\\)/);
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

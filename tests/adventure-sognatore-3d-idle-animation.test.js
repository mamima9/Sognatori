import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/Lumequieto3D.jsx", import.meta.url), "utf8");

test("wild rigged Sognatori receive deterministic individual autonomous behaviors", () => {
  for (const fragment of [
    "modelBillboards.push({group,phase:index*.73,model:sognatoreModel,homeX:x,homeZ:z,behavior:",
    'if(["piocino","nina","dragociocco","fierononno","pepe"].includes(id))return "fly"',
    'if(["talpitrippa","fourmori"].includes(id))return "dig"',
    'if(["moci-moci","pequeno","cenere"].includes(id))return "hop"',
    'case "fly":bob=.42',
    'case "dig":bob=.035',
    'case "hop":bob=Math.pow',
    'case "stalk":ox=Math.sin',
    'case "spin":yaw=seconds*1.35',
    'case "sway":yaw=Math.sin',
    'case "patrol":ox=Math.sin',
    "nearPlayer=Math.hypot(avatar.position.x-homeX,avatar.position.z-homeZ)<5",
    "model?.userData?.updateAnimation?.(seconds,moving,behavior)"
  ]) assert.ok(source.includes(fragment), "Missing autonomous behavior fragment: " + fragment);
});

test("selected articulated avatar uses the movement rig bob and advances its own animation", () => {
  assert.match(source, /rig\.position\.y=Math\.max\(0,Math\.sin\(walk\)\*\.07\)/);
  assert.match(source, /rig\.position\.y=Math\.max\(0,Math\.sin\(t\*\.0018\)\*\.025\)/);
  assert.match(source, /characterModelRef\.current\.userData\?\.updateAnimation\?\.\(t\/1000,movingNow\|\|avatar\.position\.y>\.15\)/);
  assert.match(source, /characterModelRef\.current\.position\.y=Math\.max\(rig\.position\.y,characterModelRef\.current\.userData\?\.groundLift\|\|0\)/);
  assert.match(source, /characterModelRef\.current=sognatoreModel/);
});

test("selected model reference is cleared after disposal", () => {
  assert.match(source, /if\(characterModelRef\.current===sognatoreModel\)characterModelRef\.current=null/);
});

test("remote articulated avatars animate idle and movement without changing synced root position", () => {
  assert.match(source, /phase:\[\.\.\.String\(id\)\]\.reduce/);
  assert.match(source, /entry\.moving=entry\.lastX!==null/);
  assert.match(source, /entry\.model\.position\.y=Math\.max\(Math\.sin\(t\*\(entry\.moving\?\.004:\.0018\)\+entry\.phase\)\*\(entry\.moving\?\.055:\.025\),entry\.model\.userData\?\.groundLift\|\|0\)/);
  assert.match(source, /entry\.model\.userData\?\.updateAnimation\?\.\(t\/1000,entry\.moving\)/);
});

test("remote model geometry and materials are disposed on departure and scene teardown", () => {
  assert.ok((source.match(/disposeAdventureModel\(entry\.model\)/g)||[]).length >= 3, "remote models must be disposed on departure and teardown paths");
});

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const models = readFileSync(new URL("../src/lib/adventureGLBModels.js", import.meta.url), "utf8");
const roster = readFileSync(new URL("../src/lib/sognatoriData.js", import.meta.url), "utf8");

const entries = [
  { number: 58, id: "biglia", file: "biglia.glb" },
  { number: 59, id: "brama", file: "brama.glb" },
  { number: 60, id: "lumen", file: "lumen.glb" },
  { number: 61, id: "ponce", file: "ponce.glb" },
  { number: 62, id: "sanlegno", file: "sanlegno.glb" },
  { number: 64, id: "vudele", file: "vudele.glb" },
];

test("Sognatori 58-62 and 64 have GLB assets registered for Avventura", () => {
  for (const entry of entries) {
    assert.match(roster, new RegExp('id: "' + entry.id + '"[\\s\\S]{0,100}numero: ' + entry.number));
    assert.ok(models.includes(entry.id + ': "/models/' + entry.file + '"'));
    assert.ok(existsSync(new URL("../public/models/" + entry.file, import.meta.url)), "missing " + entry.file);
  }
});

test("Sognatore 63 Trix remains without a GLB and has no substitute assigned", () => {
  assert.match(roster, /id: "trix"/);
  assert.doesNotMatch(models, /trix:/);
  assert.equal(existsSync(new URL("../public/models/trix.glb", import.meta.url)), false);
});

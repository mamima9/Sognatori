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
  { number: 63, id: "trix", file: "model (25).glb", urlFile: "model%20(25).glb" },
  { number: 64, id: "vudele", file: "vudele.glb" },
];

test("Sognatori 58-64 have GLB assets registered for Avventura", () => {
  for (const entry of entries) {
    assert.match(roster, new RegExp('id: "' + entry.id + '"[\\s\\S]{0,100}numero: ' + entry.number));
    assert.ok(models.includes(entry.id + ': "/models/' + (entry.urlFile || entry.file) + '"'));
    assert.ok(existsSync(new URL("../public/models/" + entry.file, import.meta.url)), "missing " + entry.file);
  }
});

test("Sognatore 63 Trix uses its dedicated model (25) GLB", () => {
  assert.match(roster, new RegExp('id: "trix"[\\s\\S]{0,100}numero: 63'));
  assert.match(models, new RegExp('trix: "/models/model%20\\\\(25\\\\)\\\\.glb"'));
  assert.equal(existsSync(new URL("../public/models/model (25).glb", import.meta.url)), true);
});

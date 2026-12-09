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
];

test("Sognatori 58-62 have GLB assets registered for Avventura", () => {
  for (const entry of entries) {
    assert.match(roster, new RegExp('numero: ' + entry.number + '[\\s\\S]{0,100}id: "' + entry.id + '"'));
    assert.match(models, new RegExp(entry.id + ': "/models/' + entry.file.replace(".", "\\\\.") + '"'));
    assert.ok(existsSync(new URL("../public/models/" + entry.file, import.meta.url)), "missing " + entry.file);
  }
});

test("Sognatori 63 and 64 remain without GLB files and must not be assigned a substitute", () => {
  for (const id of ["trix", "vudele"]) {
    assert.match(roster, new RegExp('id: "' + id + '"'));
    assert.doesNotMatch(models, new RegExp(id + ':'));
    assert.equal(existsSync(new URL("../public/models/" + id + ".glb", import.meta.url)), false);
  }
});

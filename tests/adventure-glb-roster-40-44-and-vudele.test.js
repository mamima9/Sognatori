import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const models = readFileSync(new URL("../src/lib/adventureGLBModels.js", import.meta.url), "utf8");
const roster = readFileSync(new URL("../src/lib/sognatoriData.js", import.meta.url), "utf8");

const entries = [
  { id: "zibelle", file: "zibelle.glb" },
  { id: "lattelo", file: "lattelo.glb" },
  { id: "muccanza", file: "muccanza.glb" },
  { id: "cardinero", file: "cardinero.glb" },
  { id: "belligonghi-umami", file: "belligonghi%20umami.glb", diskFile: "belligonghi umami.glb" },
  { id: "vudele", file: "vudele.glb" },
];

test("Newly uploaded Sognatori GLBs are registered for Avventura", () => {
  for (const entry of entries) {
    assert.match(roster, new RegExp('id: "' + entry.id + '"'));
    assert.ok((models.includes(entry.id + ': "/models/' + entry.file + '"') || models.includes('"' + entry.id + '": "/models/' + entry.file + '"')), "missing mapping for " + entry.id);
    assert.ok(existsSync(new URL("../public/models/" + (entry.diskFile || entry.file), import.meta.url)), "missing GLB " + entry.id);
  }
});

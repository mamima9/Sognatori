import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_WORLD_CITY_OPTIONS } from "../src/lib/adventureWorldCities.js";

const audit = readFileSync(new URL("../docs/AVVENTURA_3D_RESTORATION_AUDIT.md", import.meta.url), "utf8");

test("the restoration audit has a row for every 3D destination", () => {
  const rows = audit.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| Destinazione"));
  for (const city of ADVENTURE_WORLD_CITY_OPTIONS) {
    assert.ok(rows.some((row) => row.includes("| " + city.city + " |")), city.city + " must have an explicit audit row");
  }
  assert.equal(rows.length >= ADVENTURE_WORLD_CITY_OPTIONS.length, true);
});

test("the audit does not equate city shells with full legacy restoration", () => {
  assert.match(audit, /non equivale al ripristino estetico completo/i);
  assert.match(audit, /Interni, dungeon, puzzle, minigiochi e negozi \| DA AUDITARE/);
  assert.match(audit, /64 Sognatori giocabili e abilità di campo \| DA AUDITARE/);
});

test("the audit records database, PR and production safeguards", () => {
  assert.match(audit, /Non unire la draft PR #62/);
  assert.match(audit, /Non dichiarare una migrazione applicata senza conferma/);
  assert.match(audit, /non equivale a un deploy Production READY/);
});

import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("ability coverage safely treats non-array roster input as empty backlog", () => {
  for (const roster of [null, undefined, {}, "talpitrippa"]) {
    const coverage = getAdventureWorldAbilityCoverage(roster);
    assert.equal(coverage.total, 0);
    assert.equal(coverage.implementedCount, 0);
    assert.equal(coverage.pendingCount, 0);
    assert.equal(coverage.coverage, 0);
  }
});
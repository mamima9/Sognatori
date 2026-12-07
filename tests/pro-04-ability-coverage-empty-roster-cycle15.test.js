import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("empty or malformed rosters report zero coverage without inventing abilities", () => {
  for (const roster of [[], null, {}, "talpitrippa"]) {
    const coverage = getAdventureWorldAbilityCoverage(roster);
    assert.equal(coverage.total, 0);
    assert.equal(coverage.implementedCount, 0);
    assert.equal(coverage.pendingCount, 0);
    assert.equal(coverage.coverage, 0);
  }
});
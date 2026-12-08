import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbility, getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("ability coverage counts each roster id once and leaves unknown abilities pending", () => {
  const coverage = getAdventureWorldAbilityCoverage([
    { id: "talpitrippa" }, { id: "talpitrippa" }, { id: "not-yet-implemented" },
  ]);
  assert.equal(coverage.total, 2);
  assert.equal(coverage.implementedCount, 1);
  assert.equal(coverage.pendingCount, 1);
  assert.equal(getAdventureWorldAbility("not-yet-implemented"), null);
});
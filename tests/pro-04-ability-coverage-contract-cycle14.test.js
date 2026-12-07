import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbility, getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("ability coverage deduplicates valid ids and leaves unknown abilities pending", () => {
  const result = getAdventureWorldAbilityCoverage([
    { id: "talpitrippa" }, { id: "talpitrippa" }, { id: "ripple" },
    { id: "future-character" }, { id: "" }, null,
  ]);
  assert.equal(result.total, 3);
  assert.equal(result.implementedCount, 2);
  assert.equal(result.pendingCount, 1);
  assert.deepEqual(result.implemented, ["talpitrippa", "ripple"]);
  assert.deepEqual(result.pending, ["future-character"]);
  assert.equal(getAdventureWorldAbility("future-character"), null);
  assert.ok(Object.isFrozen(result));
});
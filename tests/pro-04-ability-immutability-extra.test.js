import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("ability coverage cannot be mutated by UI consumers", () => {
  const report = getAdventureWorldAbilityCoverage([{ id: "talpitrippa" }, { id: "unknown" }]);
  assert.ok(Object.isFrozen(report));
  assert.ok(Object.isFrozen(report.implemented));
  assert.ok(Object.isFrozen(report.pending));
  assert.throws(() => report.pending.push("invented"), TypeError);
});

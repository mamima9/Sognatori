import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("ability coverage counts each roster identity once and keeps unknown abilities pending", () => {
  const result = getAdventureWorldAbilityCoverage([
    { id: "talpitrippa" }, { id: "talpitrippa" }, { id: "unknown-dreamer" },
  ]);
  assert.equal(result.total, 2);
  assert.equal(result.implementedCount, 1);
  assert.deepEqual(result.pending, ["unknown-dreamer"]);
});
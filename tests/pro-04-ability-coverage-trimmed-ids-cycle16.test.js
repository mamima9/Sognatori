import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";
test("ability coverage trims IDs before deduplicating the roster", () => {
  const result = getAdventureWorldAbilityCoverage([{ id: " talpitrippa " }, { id: "talpitrippa" }, { id: "  " }]);
  assert.equal(result.total, 1);
  assert.deepEqual(result.implemented, ["talpitrippa"]);
});
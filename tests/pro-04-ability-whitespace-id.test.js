import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("whitespace-only roster identifiers do not inflate ability coverage", () => {
  const result = getAdventureWorldAbilityCoverage([{ id: "   " }, { id: "talpitrippa" }]);
  assert.equal(result.total, 1);
  assert.deepEqual(result.implemented, ["talpitrippa"]);
});

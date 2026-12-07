import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("ability coverage ignores empty IDs and malformed roster entries", () => {
  const result = getAdventureWorldAbilityCoverage([null, {}, { id: "" }, { id: "talpitrippa" }, { id: "unknown" }]);
  assert.equal(result.total, 2);
  assert.deepEqual(result.implemented, ["talpitrippa"]);
  assert.deepEqual(result.pending, ["unknown"]);
});

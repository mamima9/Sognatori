import test from "node:test";
import assert from "node:assert/strict";
import {
  getTrustTrialSelectionRules,
  getTrustTrialActivePlayers,
  validateTrustTrialTeamSelection,
} from "../src/lib/adventureTrustTrialRules.js";

test("Trust Trial allocates exactly four Sognatori for one to four active players", () => {
  assert.deepEqual(getTrustTrialSelectionRules(1).distribution, [4]);
  assert.deepEqual(getTrustTrialSelectionRules(2).distribution, [2, 2]);
  assert.deepEqual(getTrustTrialSelectionRules(3).distribution, [2, 1, 1]);
  assert.deepEqual(getTrustTrialSelectionRules(4).distribution, [1, 1, 1, 1]);
  assert.equal(getTrustTrialSelectionRules(5), null);
});

test("five-player vote leaves exactly four active participants", () => {
  assert.deepEqual(
    getTrustTrialActivePlayers(["a", "b", "c", "d", "e"], "c"),
    ["a", "b", "d", "e"],
  );
});

test("team selection validates the 2+1+1 distribution and rejects duplicates", () => {
  assert.equal(validateTrustTrialTeamSelection(3, [["a", "b"], ["c"], ["d"]]), true);
  assert.equal(validateTrustTrialTeamSelection(3, [["a"], ["b"], ["c"]]), false);
  assert.equal(validateTrustTrialTeamSelection(2, [["a", "b"], ["b", "c"]]), true);
  assert.equal(validateTrustTrialTeamSelection(2, [["a", "a"], ["b", "c"]]), false);
  assert.equal(validateTrustTrialTeamSelection(4, [["a"], ["b"], ["c"], ["d"]]), true);
});

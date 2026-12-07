import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_ABILITIES, getAdventureWorldAbility, getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("only catalogued canonical abilities are reported as implemented", () => {
  for (const [id, ability] of Object.entries(ADVENTURE_WORLD_ABILITIES)) {
    assert.equal(getAdventureWorldAbility(id), ability);
    assert.ok(ability.name && ability.behavior && ability.activation);
  }
  assert.equal(getAdventureWorldAbility("unknown-character"), null);
});

test("coverage deduplicates roster IDs and keeps unknown abilities pending", () => {
  const result = getAdventureWorldAbilityCoverage([{id:"talpitrippa"},{id:"talpitrippa"},{id:"unknown"}]);
  assert.equal(result.total, 2);
  assert.deepEqual(result.implemented, ["talpitrippa"]);
  assert.deepEqual(result.pending, ["unknown"]);
});
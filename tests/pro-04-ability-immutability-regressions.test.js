import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_ABILITIES, getAdventureWorldAbility } from "../src/lib/adventureWorldAbilities.js";

test("canonical ability records cannot be modified by UI consumers", () => {
  const ability = getAdventureWorldAbility("talpitrippa");
  assert.ok(Object.isFrozen(ADVENTURE_WORLD_ABILITIES));
  assert.ok(Object.isFrozen(ability));
  assert.throws(() => { ability.name = "Invented"; }, TypeError);
  assert.equal(getAdventureWorldAbility("talpitrippa").name, "Scavo");
});

import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";

test("ability coverage is order-independent and counts identities rather than duplicate roster rows", () => {
  const a = getAdventureWorldAbilityCoverage([{id:"talpitrippa"},{id:"unknown"},{id:"talpitrippa"}]);
  const b = getAdventureWorldAbilityCoverage([{id:"talpitrippa"},{id:"talpitrippa"},{id:"unknown"}]);
  assert.equal(a.total, b.total);
  assert.equal(a.implementedCount, b.implementedCount);
  assert.equal(a.pendingCount, b.pendingCount);
  assert.equal(a.pendingCount, 1);
});
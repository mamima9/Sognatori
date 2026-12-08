import test from "node:test";
import assert from "node:assert/strict";
import { getAdventureWorldAbility, getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";
test("coverage deduplicates roster IDs and keeps unknown abilities pending",()=>{const r=getAdventureWorldAbilityCoverage([{id:"talpitrippa"},{id:"talpitrippa"},{id:"piocino"},{id:"unknown-canonical-entry"}]);assert.equal(r.total,3);assert.equal(r.implementedCount,2);assert.equal(r.pendingCount,1);assert.deepEqual(r.pending,["unknown-canonical-entry"]);assert.equal(r.coverage,2/3);});
test("unknown abilities are never fabricated",()=>assert.equal(getAdventureWorldAbility("unknown-canonical-entry"),null));

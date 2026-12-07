import test from "node:test"; import assert from "node:assert/strict"; import { getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";
test("ability coverage reports implemented and pending roster counts",()=>{const c=getAdventureWorldAbilityCoverage([{id:"talpitrippa"},{id:"unknown"},{id:"gunvallo"}]);assert.equal(c.implementedCount,2);assert.equal(c.pendingCount,1);assert.equal(c.coverage,2/3);});

test("ability coverage ignores empty and duplicate roster identifiers",()=>{const c=getAdventureWorldAbilityCoverage([{id:"talpitrippa"},{id:"talpitrippa"},{id:""},{id:null},{id:"unknown"}]);assert.equal(c.total,2);assert.deepEqual(c.implemented,["talpitrippa"]);assert.deepEqual(c.pending,["unknown"]);});

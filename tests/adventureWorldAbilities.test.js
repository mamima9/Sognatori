import test from "node:test";
import assert from "node:assert/strict";
import { ADVENTURE_WORLD_ABILITIES,getAdventureWorldAbility,getAdventureWorldAbilityCoverage } from "../src/lib/adventureWorldAbilities.js";
import { ROSTER_AVVENTURA } from "../src/lib/sognatoriData.js";
test("known active abilities expose complete player-facing controls",()=>{for(const [id,a] of Object.entries(ADVENTURE_WORLD_ABILITIES)){assert.ok(a.name,id);assert.ok(a.label,id);assert.ok(a.activation,id);assert.ok(a.behavior,id);}});
test("unknown abilities stay explicitly unimplemented",()=>{assert.equal(getAdventureWorldAbility("unknown-sognatore"),null);const c=getAdventureWorldAbilityCoverage(ROSTER_AVVENTURA);assert.equal(c.total,c.implemented.length+c.pending.length);assert.ok(c.pending.length>0);});
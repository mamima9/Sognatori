import test from "node:test";
import assert from "node:assert/strict";
import { applyWorldPlayerChange } from "../src/lib/adventureWorldSession.js";
test("realtime updates replace one member without duplicating the roster",()=>{const a={user_id:"u1",session_id:"s1",joined_at:"2026-01-01"},b={user_id:"u2",session_id:"s1",joined_at:"2026-01-02"};const r=applyWorldPlayerChange([a,b],{eventType:"UPDATE",new:{...a,player_name:"Updated"}},{sessionId:"s1"});assert.equal(r.length,2);assert.equal(r.filter(x=>x.user_id==="u1").length,1);assert.equal(r[0].player_name,"Updated");});
test("events from another session cannot contaminate the local roster",()=>{const current=[{user_id:"u1",session_id:"s1"}];assert.deepEqual(applyWorldPlayerChange(current,{eventType:"INSERT",new:{user_id:"u2",session_id:"s2"}},{sessionId:"s1"}),current);});

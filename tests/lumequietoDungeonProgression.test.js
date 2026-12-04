import test from "node:test";
import assert from "node:assert/strict";
import { createAdventureWorldSessionClient } from "../src/lib/adventureWorldSession.js";

const sessionId = "00000000-0000-4000-8000-000000000001";
function clientWithRpc() {
  const calls = [];
  const supabase = {
    rpc: async (name,args) => { calls.push({name,args}); return {data:{ok:true,stage:args.p_next_stage},error:null}; },
    channel: () => ({}),
    removeChannel: async () => {},
  };
  return { client:createAdventureWorldSessionClient(supabase), calls };
}

test("Lumequieto stage advance only accepts the next sequential chapter", async () => {
  const {client,calls}=clientWithRpc();
  const result=await client.advanceLumequietoStage(sessionId,0,1);
  assert.equal(result.stage,1);
  assert.deepEqual(calls[0],{name:"adventure_world_advance_lumequieto_stage",args:{
    p_session_id:sessionId,p_expected_stage:0,p_next_stage:1,
  }});
  assert.throws(()=>client.advanceLumequietoStage(sessionId,0,2),/Passaggio di capitolo/);
  assert.throws(()=>client.advanceLumequietoStage(sessionId,3,4),/Passaggio di capitolo/);
});


test("Lumequieto authored exploration and clue events use the shared progression RPC", async () => {
  const {client,calls}=clientWithRpc();
  await client.recordLumequietoEvent(sessionId,{eventType:"explore",stage:0,eventId:"Piazza"});
  await client.recordLumequietoEvent(sessionId,{eventType:"clue",stage:0,eventId:"lanternKeeper"});
  assert.deepEqual(calls.map(call=>call.name),[
    "adventure_world_record_lumequieto_event",
    "adventure_world_record_lumequieto_event",
  ]);
  assert.deepEqual(calls[0].args,{p_session_id:sessionId,p_event_type:"explore",p_stage:0,p_event_id:"Piazza"});
  assert.throws(()=>client.recordLumequietoEvent(sessionId,{eventType:"clue",stage:0,eventId:"invented"}),/non riconosciuti/);
  assert.throws(()=>client.recordLumequietoEvent(sessionId,{eventType:"explore",stage:4,eventId:"Piazza"}),/Capitolo/);
});

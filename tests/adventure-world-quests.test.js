import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
 ADVENTURE_WORLD_RESIDENT_CITY_IDS,ADVENTURE_WORLD_RESIDENT_QUEST_TARGET,ADVENTURE_WORLD_RESOURCE_NODE_COUNT,
 canCraftAdventureWorldFieldKit,getAdventureResidentQuest,getAdventureResidentQuestView,
 getAdventureWorldCollectedResourceIds,getAdventureWorldMaterialTotal,getAdventureWorldResourceSourceIds,
 normalizeAdventureWorldProgression
} from "../src/lib/adventureWorldQuests.js";
import { createAdventureWorldSessionClient } from "../src/lib/adventureWorldSession.js";
const expectedCities=["demone","robot","natura","nuvola","umano","luce","dolce","marino","orso","mago","salato"];
test("all eleven original faction cities have authored resident requests",()=>{
 assert.deepEqual([...ADVENTURE_WORLD_RESIDENT_CITY_IDS].sort(),[...expectedCities].sort());
 assert.equal(ADVENTURE_WORLD_RESIDENT_QUEST_TARGET,3);
 for(const cityId of expectedCities){const quest=getAdventureResidentQuest(cityId);assert.ok(quest?.giver&&quest?.title&&quest?.request&&quest?.completion);assert.equal(quest.cityId,cityId);assert.ok(quest.material);}
 for(const specialCity of ["lumequieto","arabnite","amargenta","unknown"])assert.equal(getAdventureResidentQuest(specialCity),null);
});
test("each faction city exposes five stable resource nodes and no private-city nodes",()=>{
 assert.equal(ADVENTURE_WORLD_RESOURCE_NODE_COUNT,5);
 for(const cityId of expectedCities){const ids=getAdventureWorldResourceSourceIds(cityId);assert.equal(ids.length,5);assert.equal(new Set(ids).size,5);assert.deepEqual(ids,["01","02","03","04","05"].map(s=>cityId+"-vein-"+s));}
 assert.deepEqual(getAdventureWorldResourceSourceIds("arabnite"),[]);
 assert.deepEqual(getAdventureWorldResourceSourceIds("amargenta"),[]);
});
test("shared progression normalization rejects malformed, private and prototype-like data",()=>{
 const saved=JSON.parse('{"revision":7,"field_kits":8,"resident_quests":{"natura":{"status":"accepted","progress":2,"material":"Germogli"},"demone":{"status":"completed","progress":3,"material":"Braci"},"robot":{"status":"accepted","progress":1,"material":"Germogli"},"arabnite":{"status":"accepted","progress":1,"material":"Frammenti"},"__proto__":{"status":"completed","progress":3,"material":"Braci"}},"materials":{"Germogli":"4.9","Braci":-2,"Unknown":500,"Rune":2},"collected_sources":{"natura":["natura-vein-01","natura-vein-01","natura-vein-99"],"arabnite":["arabnite-vein-01"]}}');
 const normalized=normalizeAdventureWorldProgression(saved);
 assert.equal(normalized.revision,7);assert.equal(normalized.field_kits,3);
 assert.deepEqual(normalized.resident_quests,{natura:{status:"accepted",progress:2,material:"Germogli"},demone:{status:"completed",progress:3,material:"Braci"}});
 assert.deepEqual(normalized.materials,{Germogli:4,Rune:2});assert.deepEqual(normalized.collected_sources,{natura:["natura-vein-01"]});
 assert.equal(Object.getPrototypeOf(normalized.resident_quests),Object.prototype);
 assert.deepEqual(normalizeAdventureWorldProgression(null).resident_quests,{});
});
test("quest view distinguishes available, accepted, ready, completed and unavailable",()=>{
 assert.equal(getAdventureResidentQuestView({},"natura").status,"available");
 assert.equal(getAdventureResidentQuestView({resident_quests:{natura:{status:"accepted",progress:2,material:"Germogli"}}},"natura").status,"accepted");
 assert.equal(getAdventureResidentQuestView({resident_quests:{natura:{status:"accepted",progress:3,material:"Germogli"}}},"natura").status,"ready");
 assert.equal(getAdventureResidentQuestView({resident_quests:{natura:{status:"completed",progress:3,material:"Germogli"}}},"natura").status,"completed");
 assert.equal(getAdventureResidentQuestView({},"arabnite").status,"unavailable");
});
test("shared materials and field-kit crafting use the three-material recipe",()=>{
 const progression={materials:{Germogli:2,Braci:1},field_kits:0};
 assert.equal(getAdventureWorldMaterialTotal(progression),3);assert.equal(canCraftAdventureWorldFieldKit(progression),true);
 assert.equal(canCraftAdventureWorldFieldKit({materials:{Germogli:99},field_kits:3}),false);
 assert.equal(canCraftAdventureWorldFieldKit({materials:{Germogli:2},field_kits:0}),false);
 assert.deepEqual(getAdventureWorldCollectedResourceIds({collected_sources:{natura:["natura-vein-01","natura-vein-99"]}},"natura"),["natura-vein-01"]);
});
test("session client validates and sends shared quest, resource and field-kit RPCs",async()=>{
 const calls=[];const fakeSupabase={rpc:async(name,args)=>{calls.push({name,args});return {data:{ok:true},error:null};},channel:()=>({on(){return this;},subscribe(){return this;}}),removeChannel:async()=>{}};
 const client=createAdventureWorldSessionClient(fakeSupabase),sessionId="123e4567-e89b-42d3-a456-426614174000";
 await client.residentQuestAction(sessionId,"natura","accept");await client.collectFactionMaterial(sessionId,"natura","natura-vein-01");await client.craftFieldKit(sessionId);
 assert.deepEqual(calls.map(c=>c.name),["adventure_world_resident_quest_action","adventure_world_collect_faction_material","adventure_world_craft_field_kit"]);
 assert.equal(calls[0].args.p_action,"accept");assert.equal(calls[1].args.p_source_id,"natura-vein-01");
 assert.throws(()=>client.residentQuestAction(sessionId,"arabnite","accept"));
 assert.throws(()=>client.collectFactionMaterial(sessionId,"natura","natura-vein-99"));
 assert.throws(()=>client.residentQuestAction(sessionId,"natura","delete"));
});
test("the 3D scene, session client and SQL expose only the server-authoritative quest loop",()=>{
 const scene=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
 const page=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");
 const session=readFileSync(new URL("../src/lib/adventureWorldSession.js",import.meta.url),"utf8");
 const migration=readFileSync(new URL("../supabase/migrations/202612020004_adventure_world_resident_quests.sql",import.meta.url),"utf8");
 assert.match(scene,/"resident-quest"/);assert.match(scene,/type:"faction-material"/);assert.match(scene,/__setCollectedResourceIds/);
 assert.match(page,/worldSession\.residentQuestAction/);assert.match(page,/worldSession\.collectFactionMaterial/);assert.match(page,/worldSession\.craftFieldKit/);assert.match(page,/collectedResourceIds=\{collectedResourceIds\}/);
 assert.match(session,/adventure_world_resident_quest_action/);assert.match(session,/adventure_world_collect_faction_material/);assert.match(session,/adventure_world_craft_field_kit/);
 assert.match(migration,/security definer/gi);assert.match(migration,/set search_path=public,pg_temp/gi);assert.match(migration,/for update/gi);assert.match(migration,/auth\.uid\(\)/gi);
 assert.match(migration,/v_session\.world_state->>'city_id'/i);assert.match(migration,/adventure_world_valid_resident_source/);assert.match(migration,/already_collected/i);assert.match(migration,/RESIDENT_QUEST_REQUIRED/);
 assert.match(migration,/grant execute on function public\.adventure_world_resident_quest_action\(uuid,text,text\) to authenticated/i);
 assert.match(migration,/grant execute on function public\.adventure_world_collect_faction_material\(uuid,text,text\) to authenticated/i);
 assert.doesNotMatch(migration,/drop table|delete from public\.sognatore_card_instances|update public\.sognatore_card_instances/i);
});
test("the 13 original-city restoration checklist stays explicit and Arabnite remains a special destination",()=>{
 const docs=readFileSync(new URL("../docs/unified-avventura-3d.md",import.meta.url),"utf8");
 for(const city of ["Braciombra","Ferrovia","Verdelume","Altacielo","Crocevia","Auroria","Zuccherìa","Marequieto","Zannaforte","Arcania","Salmastra","Lumequieto","Amargenta"])assert.ok(docs.includes(city),"restoration checklist is missing "+city);
 assert.match(docs,/Arabnite.*14(?:ª|a|th)? destinazione/i);assert.match(docs,/Dungeons|Dungeon/i);
});

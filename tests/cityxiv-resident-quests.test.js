import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { ADVENTURE_WORLD_CITY_OPTIONS, createAdventureWorldCityCatalog } from "../src/lib/adventureWorldCities.js";
import { createAdventureWorldSessionClient } from "../src/lib/adventureWorldSession.js";
import { getExpeditionClueReward, FIELD_KIT_BONUS } from "../src/lib/cityxiv/expeditionResources.js";

import {
  RESIDENT_QUEST_CITY_FACTIONS,
  RESIDENT_QUEST_CITY_IDS,
  RESIDENT_QUEST_TARGET,
  acceptResidentQuest,
  advanceResidentQuest,
  completeResidentQuest,
  getResidentQuestCopy,
  getResidentQuestResourceNodes,
  getResidentQuestReward,
  getResidentQuestView,
  normalizeResidentQuests,
} from "../src/lib/cityxiv/residentQuests.js";

const cities = [
  { id: "natura", faction: "Natura" },
  { id: "demone", faction: "Demone" },
  { id: "robot", faction: "Robot" },
  { id: "nuvola", faction: "Nuvola" },
  { id: "umano", faction: "Umano" },
  { id: "luce", faction: "Luce" },
  { id: "dolce", faction: "Dolce" },
  { id: "marino", faction: "Marino" },
  { id: "orso", faction: "Orso" },
  { id: "mago", faction: "Mago" },
  { id: "salato", faction: "Salato" },
  { id: "arabnite", faction: "Arabnite" },
  { id: "amargenta", faction: "Amaro" },
];

function acceptedQuest(cityId = "natura", faction = "Natura") {
  return acceptResidentQuest({}, cityId, faction, cities);
}

test("all thirteen cities have authored resident requests", () => {
  const copies = cities.map((city) => getResidentQuestCopy(city.faction));
  assert.equal(copies.length, 13);
  assert.ok(copies.every((copy) => copy && copy.title && copy.request && copy.completion));
  assert.equal(new Set(copies.map((copy) => copy.title)).size, 13);
  assert.ok(getResidentQuestCopy("Amaro"));
  assert.equal(RESIDENT_QUEST_TARGET, 3);
});

test("a resident request starts once for a matching standard city", () => {
  const accepted = acceptedQuest();
  assert.deepEqual(accepted.natura, {
    status: "accepted",
    progress: 0,
    material: "Germogli",
  });
  assert.equal(acceptResidentQuest(accepted, "natura", "Natura", cities), null);
  assert.equal(acceptResidentQuest({}, "natura", "Demone", cities), null);
  assert.equal(acceptResidentQuest({}, "amargenta", "Amaro", cities).amargenta.material, "Chicchi");
});

test("quest restore rejects malformed, mismatched and private-city records", () => {
  const restored = normalizeResidentQuests({
    natura: { status: "accepted", progress: 2, material: "Germogli" },
    demone: { status: "completed", progress: 3, material: "Braci" },
    robot: { status: "accepted", progress: 1, material: "Germogli" },
    nuvola: { status: "accepted", progress: 4, material: "Filamenti" },
    umano: { status: "completed", progress: 2, material: "Relitti" },
    amaro: { status: "accepted", progress: 1, material: "Frammenti" },
    amargenta: { status: "accepted", progress: 2, material: "Chicchi" },
    broken: null,
  }, cities);

  assert.deepEqual(restored, {
    natura: { status: "accepted", progress: 2, material: "Germogli" },
    demone: { status: "completed", progress: 3, material: "Braci" },
    amargenta: { status: "accepted", progress: 2, material: "Chicchi" },
  });
  assert.deepEqual(normalizeResidentQuests([], cities), {});
  assert.deepEqual(normalizeResidentQuests(null, cities), {});
});

test("only new matching-city materials advance an accepted request", () => {
  const accepted = acceptedQuest();
  assert.equal(advanceResidentQuest(accepted, "demone", "Demone", "Braci", 3, cities), null);
  assert.equal(advanceResidentQuest(accepted, "natura", "Natura", "Braci", 3, cities), null);
  assert.equal(advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 0, cities), null);
  assert.equal(advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 1.5, cities), null);

  const result = advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 2, cities);
  assert.deepEqual(result, {
    quests: { natura: { status: "accepted", progress: 2, material: "Germogli" } },
    gained: 2,
    progress: 2,
    ready: false,
  });
  assert.equal(accepted.natura.progress, 0);
});

test("request progress is capped at three and survives material spending", () => {
  const accepted = acceptedQuest();
  const first = advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 2, cities);
  const second = advanceResidentQuest(first.quests, "natura", "Natura", "Germogli", 5, cities);
  assert.equal(second.progress, 3);
  assert.equal(second.gained, 1);
  assert.equal(second.ready, true);
  assert.equal(advanceResidentQuest(second.quests, "natura", "Natura", "Germogli", 1, cities), null);
  assert.equal(getResidentQuestView(second.quests, "natura", "Natura").status, "ready");
});

test("only a ready request can be completed and completion is one-time", () => {
  const accepted = acceptedQuest();
  assert.equal(completeResidentQuest(accepted, "natura", cities), null);

  const ready = advanceResidentQuest(accepted, "natura", "Natura", "Germogli", 3, cities);
  const completed = completeResidentQuest(ready.quests, "natura", cities);
  assert.deepEqual(completed.natura, {
    status: "completed",
    progress: 3,
    material: "Germogli",
  });
  assert.equal(getResidentQuestView(completed, "natura", "Natura").status, "completed");
  assert.equal(completeResidentQuest(completed, "natura", cities), null);
  assert.equal(acceptResidentQuest(completed, "natura", "Natura", cities), null);
});

test("the three special-city quests persist distinct materials and complete normally", () => {
  const cases = [
    ["arabnite", "Arabnite", "Caramelle"],
    ["amargenta", "Amaro", "Chicchi"],
  ];
  for (const [cityId, faction, material] of cases) {
    const accepted = acceptResidentQuest({}, cityId, faction, cities);
    assert.equal(accepted[cityId].material, material);
    const ready = advanceResidentQuest(accepted, cityId, faction, material, 3, cities);
    assert.equal(ready.ready, true);
    const completed = completeResidentQuest(ready.quests, cityId, cities);
    assert.equal(completed[cityId].status, "completed");
    assert.equal(completed[cityId].material, material);
    assert.equal(getResidentQuestView(completed, cityId, faction).status, "completed");
  }
});

test("unknown and prototype-like city keys stay inert", () => {
  const saved = JSON.parse('{"__proto__":{"status":"accepted","progress":3,"material":"Germogli"},"constructor":{"status":"accepted","progress":3,"material":"Germogli"}}');
  const normalized = normalizeResidentQuests(saved, cities);
  assert.deepEqual(normalized, {});
  assert.equal(Object.getPrototypeOf(normalized), Object.prototype);
  assert.equal(acceptResidentQuest({}, "__proto__", "Natura", cities), null);
});

test("quest copy and view safely handle unsupported factions and malformed completion", () => {
  assert.deepEqual(getResidentQuestView({}, "amargenta", "Amaro"), {
    status: "available",
    progress: 0,
    target: 3,
    material: "Chicchi",
  });
  assert.equal(getResidentQuestCopy("Lumequieto"), null);
  assert.equal(getResidentQuestCopy("Arabnite").title, "Una scorta per il bazar");
  assert.deepEqual(getResidentQuestView({
    natura: { status: "completed", progress: 2, material: "Germogli" },
  }, "natura", "Natura"), {
    status: "available",
    progress: 0,
    target: 3,
    material: "Germogli",
  });
  assert.deepEqual(getResidentQuestView({}, "natura", "__proto__"), {
    status: "unavailable",
    progress: 0,
    target: 3,
    material: null,
  });
  assert.equal(getResidentQuestCopy("__proto__"), null);
  assert.equal(acceptResidentQuest({}, "fake", "__proto__", [
    { id: "fake", faction: "__proto__" },
  ]), null);
});


test("the thirteen resident quest IDs map exactly to the thirteen cities",()=>{
  const catalog=ADVENTURE_WORLD_CITY_OPTIONS.filter(city=>RESIDENT_QUEST_CITY_FACTIONS[city.id]);
  assert.equal(RESIDENT_QUEST_CITY_IDS.length,13);assert.equal(catalog.length,13);assert.ok(!RESIDENT_QUEST_CITY_IDS.includes("lumequieto"));
  for(const city of catalog){assert.equal(RESIDENT_QUEST_CITY_FACTIONS[city.id],city.faction);assert.ok(getResidentQuestCopy(city.faction));}
  assert.equal(getResidentQuestResourceNodes("amargenta","Amaro").length,3);
  assert.equal(getResidentQuestResourceNodes("arabnite","Arabnite").length,3);
});
test("each faction city has three unique, correctly typed 3D resource nodes",()=>{
  const allNodes=RESIDENT_QUEST_CITY_IDS.flatMap(cityId=>{
    const city=ADVENTURE_WORLD_CITY_OPTIONS.find(entry=>entry.id===cityId);
    return getResidentQuestResourceNodes(cityId,city.faction);
  });
  assert.equal(allNodes.length,39);assert.equal(new Set(allNodes.map(node=>node.id)).size,39);
  for(const cityId of RESIDENT_QUEST_CITY_IDS){
    const city=ADVENTURE_WORLD_CITY_OPTIONS.find(entry=>entry.id===cityId);
    const nodes=getResidentQuestResourceNodes(cityId,city.faction);
    assert.equal(nodes.length,3);
    assert.ok(nodes.every(node=>node.cityId===cityId&&node.faction===city.faction));
    assert.ok(nodes.every(node=>node.material&&node.name&&Number.isFinite(node.position.x)&&Number.isFinite(node.position.z)));
    assert.deepEqual(getResidentQuestResourceNodes(cityId,"wrong-faction"),[]);
  }
});
test("resident reward preserves the three-kit cap and falls back to three faction materials",()=>{
  assert.deepEqual(getResidentQuestReward(0),{type:"field-kit",fieldKits:1,materialBonus:0});
  assert.deepEqual(getResidentQuestReward(2),{type:"field-kit",fieldKits:3,materialBonus:0});
  assert.deepEqual(getResidentQuestReward(3),{type:"materials",fieldKits:3,materialBonus:3});
  assert.equal(getResidentQuestReward(-1),null);assert.equal(getResidentQuestReward(4),null);
});
test("the progression RPC client validates actions and exact resource-node IDs before calling Supabase",async()=>{
  const calls=[];
  const supabase={rpc:async(name,args)=>{calls.push({name,args});return {data:{ok:true},error:null};},channel:()=>({on(){return this;},subscribe(){return this;}}),removeChannel:async()=>{}};
  const client=createAdventureWorldSessionClient(supabase),sessionId="2d931f7d-2f4d-4c8a-9c2a-0f7d9d4f1b3a";
  await client.updateProgression(sessionId,{action:"accept_quest",cityId:"natura"});
  await client.updateProgression(sessionId,{action:"collect_resource",cityId:"natura",nodeId:"natura-resource-02"});
  await client.updateProgression(sessionId,{action:"complete_quest",cityId:"natura"});
  await client.updateProgression(sessionId,{action:"craft_field_kit",cityId:"demone"});
  assert.deepEqual(calls.map(call=>call.name),["adventure_world_apply_progression","adventure_world_apply_progression","adventure_world_apply_progression","adventure_world_apply_progression"]);
  assert.equal(calls[0].args.p_node_id,null);assert.equal(calls[1].args.p_node_id,"natura-resource-02");
  assert.equal(calls[3].args.p_city_id,"demone");
  assert.equal(FIELD_KIT_BONUS,3);
  assert.deepEqual(getExpeditionClueReward(0,0),{amount:1,kitUsed:false,kitBonus:0});
  assert.deepEqual(getExpeditionClueReward(1,0),{amount:2,kitUsed:false,kitBonus:0});
  assert.deepEqual(getExpeditionClueReward(0,1),{amount:4,kitUsed:true,kitBonus:3});
  assert.throws(()=>client.updateProgression(sessionId,{action:"collect_resource",cityId:"natura",nodeId:"demone-resource-01"}),/Nodo di raccolta/);
  assert.throws(()=>client.updateProgression(sessionId,{action:"delete_everything",cityId:"natura"}),/Azione di progressione/);
  assert.throws(()=>client.updateProgression(sessionId,{action:"accept_quest",cityId:"unknown-city"}),/Città senza incarichi/);
  assert.equal(calls.length,4);
});
test("the session progression migration is member-only, city-bound, idempotent and non-destructive",()=>{
  const migration=readFileSync(new URL("../supabase/migrations/202612020004_adventure_world_resident_quests.sql",import.meta.url),"utf8");
  const expeditionMigration=readFileSync(new URL("../supabase/migrations/202612020005_adventure_world_expedition_inventory.sql",import.meta.url),"utf8");
  const reconciliationMigration=readFileSync(new URL("../supabase/migrations/202612050001_reconcile_adventure_world_progression.sql",import.meta.url),"utf8");
  assert.ok(migration.includes("create or replace function public.adventure_world_apply_progression"));
  assert.ok(migration.includes("security definer"));
  assert.ok(migration.includes("auth.uid()"));
  assert.ok(migration.includes("adventure_world_players"));
  assert.ok(migration.includes("for update"));
  assert.ok(migration.includes("resident_quests"));
  assert.ok(migration.includes("collected_nodes"));
  assert.ok(migration.includes("grant execute on function public.adventure_world_apply_progression(uuid, text, text, text) to authenticated"));
  for(const cityId of ["arabnite","amargenta"])assert.ok(reconciliationMigration.includes("'"+cityId+"'"));
  for(const material of ["Lanterne","Caramelle","Chicchi"])assert.ok(reconciliationMigration.includes("'"+material+"'"));
  assert.ok(expeditionMigration.includes("craft_field_kit"));
  assert.ok(expeditionMigration.includes("discovery_counts"));
  assert.ok(expeditionMigration.includes("v_reward_amount:=1+(v_discovery_count%2)"));
  assert.ok(expeditionMigration.includes("v_kit_bonus:=3"));
  assert.ok(expeditionMigration.includes("already_collected"));
  assert.ok(expeditionMigration.includes("already_completed"));
  assert.ok(expeditionMigration.includes("grant execute on function public.adventure_world_apply_progression(uuid, text, text, text) to authenticated"));
  assert.ok(!migration.includes("delete from public.sognatore_card_instances"));
  assert.ok(!migration.includes("update public.sognatore_card_instances"));
  assert.ok(!expeditionMigration.includes("delete from public.sognatore_card_instances"));
  assert.ok(!expeditionMigration.includes("update public.sognatore_card_instances"));
});


test("resident quests are wired into the live 3D city scene and shared session UI",()=>{
  const scene=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
  const page=readFileSync(new URL("../src/pages/UnifiedAvventura3D.jsx",import.meta.url),"utf8");
  const session=readFileSync(new URL("../src/lib/adventureWorldSession.js",import.meta.url),"utf8");
  const migration=readFileSync(new URL("../supabase/migrations/202612020005_adventure_world_expedition_inventory.sql",import.meta.url),"utf8");
  assert.match(scene,/getResidentQuestResourceNodes\(activeCity\.id,activeCity\.faction\)/);
  assert.match(scene,/addResidentResourceNode\(activeCity,node\)/);
  assert.match(scene,/type:"resident-resource"/);
  assert.match(scene,/type==="resident-quest"/);
  assert.match(page,/event\.type==="resident-quest"/);
  assert.match(page,/event\.type==="resident-resource"/);
  assert.match(page,/handleResidentQuestAction/);
  assert.match(page,/complete_quest/);
  assert.match(page,/worldSession\.updateProgression/);
  assert.match(session,/adventure_world_apply_progression/);
  assert.match(session,/RESIDENT_QUEST_CITY_IDS/);
  assert.match(migration,/for update/i);
  assert.match(migration,/auth\.uid\(\)/i);
  assert.match(migration,/NOT_A_SESSION_MEMBER/);
  assert.match(migration,/AVVENTURA_CITY_MISMATCH/);
  assert.match(migration,/already_collected/);
  assert.match(migration,/craft_field_kit/);
});

test("all thirteen 3D destinations retain dedicated landmarks and four authored city specials",()=>{
  const catalog=createAdventureWorldCityCatalog([], {});
  const scene=readFileSync(new URL("../src/components/Lumequieto3D.jsx",import.meta.url),"utf8");
  const cityData=readFileSync(new URL("../src/lib/adventureCampaignData.js",import.meta.url),"utf8");
  const landmarkCases=[...scene.matchAll(/case\s+"([^"]+)"/g)].map(match=>match[1]);
  const expectedIds=[
    "demone","robot","natura","nuvola","umano","luce",
    "dolce","marino","orso","mago","salato","arabnite","amargenta",
  ];
  assert.deepEqual(ADVENTURE_WORLD_CITY_OPTIONS.map(city=>city.id),expectedIds);
  assert.equal(catalog.length,13);
  for(const city of catalog){
    assert.ok(city.landmark,city.id+" must keep its authored landmark id");
    assert.ok(landmarkCases.includes(city.landmark),city.id+" landmark must have a dedicated 3D renderer case");
    assert.equal(city.specials.length,4,city.id+" must keep its four authored city landmarks/specials");
  }
  assert.equal(new Set(catalog.map(city=>city.landmark)).size,13,"every destination must have a distinct landmark renderer");
  assert.ok((cityData.match(/npcs\s*:/g)||[]).length>=11,"legacy faction lore must retain NPC dialogue catalogs");
  for(const cityId of ["arabnite","amargenta"]){
    const city=catalog.find(entry=>entry.id===cityId);
    assert.ok(city.npcs.length>0,cityId+" must retain its authored extra residents");
    assert.ok(city.npcs.every(npc=>typeof npc.name==="string"&&npc.name.length>0&&typeof npc.dialogue==="string"&&npc.dialogue.length>0));
  }
});

test("resident quest givers are official district-guide Sognatori, not retired NPC names", () => {
  const guideByFaction = {
    Natura: "Cillymbu",
    Demone: "Pepe",
    Robot: "Deb",
    Nuvola: "Eroe",
    Umano: "Sparkly",
    Luce: "Nina",
    Dolce: "Cancucc",
    Marino: "Aragostino",
    Orso: "Ring-Ape",
    Mago: "Adli",
    Salato: "Toasty",
    Arabnite: "Adli",
    Amaro: "Bibito",
  };
  const allCopy = cities.map((city) => {
    const copy = getResidentQuestCopy(city.faction);
    assert.ok(copy.request.includes(guideByFaction[city.faction]), city.id + " must use its official Sognatore guide");
    return [copy.title, copy.request, copy.completion].join(" ");
  }).join(" ");
  for (const retiredName of ["Ruga", "Elda", "Bit", "Cirra", "Mira", "Aurelia", "Miel", "Nerio", "Bruma", "Merl", "Saleh"]) {
    assert.ok(!allCopy.includes(retiredName), retiredName + " must not appear in resident quests");
  }
});

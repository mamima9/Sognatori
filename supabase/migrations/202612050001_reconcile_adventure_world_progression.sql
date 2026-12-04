-- Reconciliation migration for the 4 December Avventura progression RPCs.
-- Safe to re-run: this file only uses CREATE OR REPLACE FUNCTION, GRANT and schema-cache notification.
-- It writes no player, session, card, inventory or progression rows.


-- ===== Restore resident quests, expedition inventory and hidden-vein RPCs =====

-- Ensure the expedition progression RPCs are present even on projects where the earlier
-- migration batch was not applied, then refresh PostgREST's function schema cache.
-- Safe to re-run: both RPC definitions use CREATE OR REPLACE and preserve JSONB progression.
-- Extension of 202612020004: shared expedition materials, original clue payout and field-kit crafting.
-- Shared, server-authoritative resident quests and expedition inventory for the unified 3D Avventura.
-- Additive JSONB progression only: no legacy saves, profiles, cards or ownership are changed.
create or replace function public.adventure_world_apply_progression(
 p_session_id uuid,p_action text,p_city_id text,p_node_id text default null
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
 v_user uuid:=auth.uid();v_status text;v_world_state jsonb;v_progression jsonb;
 v_quests jsonb;v_nodes jsonb;v_materials jsonb;v_discoveries jsonb;v_quest jsonb;
 v_material text;v_active_city text;v_kit_text text;v_kit_count integer:=0;
 v_progress_text text;v_progress integer:=0;v_material_text text;v_material_count integer:=0;
 v_discovery_text text;v_discovery_count integer:=0;v_reward_amount integer:=0;
 v_kit_used boolean:=false;v_kit_bonus integer:=0;v_material_name text;v_spent integer;
 v_remaining integer;v_consumed jsonb;v_revision_text text;v_revision integer:=0;
 v_reward jsonb:=null;v_next_state jsonb;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 if p_action is null or p_action<>all(array['accept_quest','collect_resource','complete_quest','craft_field_kit']::text[]) then raise exception 'INVALID_PROGRESSION_ACTION';end if;
 if p_action='craft_field_kit' then
  if p_city_id is null or not(p_city_id=any(array['lumequieto','demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato','arabnite','amargenta']::text[])) then raise exception 'INVALID_CRAFTING_CITY';end if;
 else
  if p_city_id is null or not(p_city_id=any(array['demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato','lumequieto','arabnite','amargenta']::text[])) then raise exception 'INVALID_RESIDENT_QUEST_CITY';end if;
  v_material:=case p_city_id
   when 'demone' then 'Braci' when 'robot' then 'Circuiti' when 'natura' then 'Germogli'
   when 'nuvola' then 'Filamenti' when 'umano' then 'Relitti' when 'luce' then 'Cristalli'
   when 'dolce' then 'Zuccheri' when 'marino' then 'Conchiglie' when 'orso' then 'Pelli'
   when 'mago' then 'Rune' when 'salato' then 'Sale'
  when 'lumequieto' then 'Lanterne' when 'arabnite' then 'Caramelle' when 'amargenta' then 'Chicchi' end;
 end if;
 select status,world_state into v_status,v_world_state from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND';end if;
 if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE';end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_A_SESSION_MEMBER';end if;
 v_active_city:=coalesce(v_world_state->>'city_id','lumequieto');
 if v_active_city is distinct from p_city_id then raise exception 'AVVENTURA_CITY_MISMATCH';end if;
 v_progression:=v_world_state->'progression';
 if v_progression is null or v_progression='null'::jsonb then v_progression:='{}'::jsonb;end if;
 if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE';end if;
 v_quests:=v_progression->'resident_quests';if v_quests is null or v_quests='null'::jsonb then v_quests:='{}'::jsonb;end if;
 v_nodes:=v_progression->'collected_nodes';if v_nodes is null or v_nodes='null'::jsonb then v_nodes:='{}'::jsonb;end if;
 v_materials:=v_progression->'materials';if v_materials is null or v_materials='null'::jsonb then v_materials:='{}'::jsonb;end if;
 v_discoveries:=v_progression->'discovery_counts';if v_discoveries is null or v_discoveries='null'::jsonb then v_discoveries:='{}'::jsonb;end if;
 if jsonb_typeof(v_quests) is distinct from 'object' or jsonb_typeof(v_nodes) is distinct from 'object'
  or jsonb_typeof(v_materials) is distinct from 'object' or jsonb_typeof(v_discoveries) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_COLLECTION';end if;
 v_kit_text:=v_progression->>'field_kits';
 if v_kit_text is null then v_kit_count:=0;elsif v_kit_text !~ '^[0-3]$' then raise exception 'INVALID_FIELD_KIT_COUNT';else v_kit_count:=v_kit_text::integer;end if;
 if p_action='accept_quest' then
  if p_node_id is not null then raise exception 'UNEXPECTED_RESOURCE_NODE';end if;
  if v_quests ? p_city_id then
   v_quest:=v_quests->p_city_id;
   if jsonb_typeof(v_quest)='object' and v_quest->>'status' in ('accepted','completed') then return jsonb_build_object('ok',true,'already_exists',true,'city_id',p_city_id,'quest',v_quest,'progress',coalesce((v_quest->>'progress')::integer,0));end if;
   raise exception 'INVALID_EXISTING_RESIDENT_QUEST';
  end if;
  v_quest:=jsonb_build_object('status','accepted','progress',0,'material',v_material);v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
 elsif p_action='collect_resource' then
  if p_node_id is null or not(p_node_id=any(array[p_city_id||'-resource-01',p_city_id||'-resource-02',p_city_id||'-resource-03']::text[])) then raise exception 'INVALID_RESIDENT_RESOURCE_NODE';end if;
  v_quest:=v_quests->p_city_id;
  if jsonb_typeof(v_quest) is distinct from 'object' or v_quest->>'status' is distinct from 'accepted' or v_quest->>'material' is distinct from v_material then raise exception 'RESIDENT_QUEST_NOT_ACCEPTED';end if;
  v_progress_text:=v_quest->>'progress';
  if v_progress_text is null or v_progress_text !~ '^[0-3]$' then raise exception 'INVALID_RESIDENT_QUEST_PROGRESS';end if;
  v_progress:=v_progress_text::integer;
  if v_nodes ? p_node_id then return jsonb_build_object('ok',true,'already_collected',true,'city_id',p_city_id,'material',v_material,'quest',v_quest,'progress',v_progress);end if;
  if v_progress>=3 then raise exception 'RESIDENT_QUEST_READY';end if;
  v_discovery_text:=v_discoveries->>p_city_id;
  if v_discovery_text is null then v_discovery_count:=0;elsif v_discovery_text !~ '^[0-9]{1,6}$' then raise exception 'INVALID_DISCOVERY_COUNT';else v_discovery_count:=v_discovery_text::integer;end if;
  -- Original expedition payout: 1/2 alternating units, plus one-time +3 for a carried kit.
  v_reward_amount:=1+(v_discovery_count%2);
  if v_kit_count>0 then v_kit_count:=v_kit_count-1;v_kit_used:=true;v_kit_bonus:=3;v_reward_amount:=v_reward_amount+v_kit_bonus;end if;
  v_material_text:=v_materials->>v_material;
  if v_material_text is null then v_material_count:=0;elsif v_material_text !~ '^[0-9]{1,6}$' then raise exception 'INVALID_RESIDENT_MATERIAL_COUNT';else v_material_count:=v_material_text::integer;end if;
  if v_material_count>999999-v_reward_amount then raise exception 'RESIDENT_MATERIAL_CAP_REACHED';end if;
  v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(v_material_count+v_reward_amount),true);
  v_discoveries:=jsonb_set(v_discoveries,array[p_city_id],to_jsonb(v_discovery_count+1),true);
  v_nodes:=jsonb_set(v_nodes,array[p_node_id],jsonb_build_object('city_id',p_city_id,'collected_at',clock_timestamp()),true);
  v_progress:=least(3,v_progress+v_reward_amount);v_quest:=jsonb_set(v_quest,'{progress}',to_jsonb(v_progress),true);v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
  v_reward:=jsonb_build_object('type','resource','amount',v_reward_amount,'kit_used',v_kit_used,'kit_bonus',v_kit_bonus);
 elsif p_action='complete_quest' then
  if p_node_id is not null then raise exception 'UNEXPECTED_RESOURCE_NODE';end if;
  v_quest:=v_quests->p_city_id;
  if jsonb_typeof(v_quest) is distinct from 'object' then raise exception 'RESIDENT_QUEST_NOT_ACCEPTED';end if;
  if v_quest->>'status'='completed' then return jsonb_build_object('ok',true,'already_completed',true,'city_id',p_city_id,'quest',v_quest,'reward',v_quest->'reward','progress',3);end if;
  if v_quest->>'status' is distinct from 'accepted' or v_quest->>'material' is distinct from v_material then raise exception 'RESIDENT_QUEST_NOT_ACCEPTED';end if;
  v_progress_text:=v_quest->>'progress';
  if v_progress_text is null or v_progress_text !~ '^[0-3]$' then raise exception 'INVALID_RESIDENT_QUEST_PROGRESS';end if;
  v_progress:=v_progress_text::integer;if v_progress<3 then raise exception 'RESIDENT_QUEST_NOT_READY';end if;
  if v_kit_count<3 then v_kit_count:=v_kit_count+1;v_reward:=jsonb_build_object('type','field-kit','field_kits',v_kit_count,'material_bonus',0);
  else
   v_material_text:=v_materials->>v_material;
   if v_material_text is null then v_material_count:=0;elsif v_material_text !~ '^[0-9]{1,6}$' then raise exception 'INVALID_RESIDENT_MATERIAL_COUNT';else v_material_count:=v_material_text::integer;end if;
   if v_material_count>999996 then raise exception 'RESIDENT_MATERIAL_CAP_REACHED';end if;
   v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(v_material_count+3),true);
   v_reward:=jsonb_build_object('type','materials','material',v_material,'amount',3,'field_kits',v_kit_count);
  end if;
  v_quest:=v_quest||jsonb_build_object('status','completed','progress',3,'reward',v_reward);v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
 elsif p_action='craft_field_kit' then
  if p_node_id is not null then raise exception 'UNEXPECTED_RESOURCE_NODE';end if;
  if v_kit_count>=3 then raise exception 'FIELD_KIT_CAP_REACHED';end if;
  v_remaining:=3;v_consumed:='[]'::jsonb;
  foreach v_material_name in array array['Germogli','Braci','Circuiti','Filamenti','Relitti','Cristalli','Zuccheri','Conchiglie','Pelli','Rune','Sale']::text[] loop
   exit when v_remaining=0;
   v_material_text:=v_materials->>v_material_name;
   if v_material_text is null then v_material_count:=0;elsif v_material_text !~ '^[0-9]{1,6}$' then raise exception 'INVALID_RESIDENT_MATERIAL_COUNT';else v_material_count:=v_material_text::integer;end if;
   v_spent:=least(v_material_count,v_remaining);
   if v_spent>0 then
    if v_material_count=v_spent then v_materials:=v_materials-v_material_name;
    else v_materials:=jsonb_set(v_materials,array[v_material_name],to_jsonb(v_material_count-v_spent),true);end if;
    v_consumed:=v_consumed||jsonb_build_array(jsonb_build_object('name',v_material_name,'amount',v_spent));
    v_remaining:=v_remaining-v_spent;
   end if;
  end loop;
  if v_remaining>0 then raise exception 'NOT_ENOUGH_EXPEDITION_MATERIALS';end if;
  v_kit_count:=v_kit_count+1;v_reward:=jsonb_build_object('type','field-kit-crafted','field_kits',v_kit_count,'consumed',v_consumed);
 end if;
 v_progression:=jsonb_set(v_progression,'{resident_quests}',v_quests,true);
 v_progression:=jsonb_set(v_progression,'{collected_nodes}',v_nodes,true);
 v_progression:=jsonb_set(v_progression,'{materials}',v_materials,true);
 v_progression:=jsonb_set(v_progression,'{discovery_counts}',v_discoveries,true);
 v_progression:=jsonb_set(v_progression,'{field_kits}',to_jsonb(v_kit_count),true);
 v_revision_text:=v_world_state->>'revision';
 if v_revision_text is not null and v_revision_text~'^[0-9]{1,9}$' then v_revision:=v_revision_text::integer;end if;
 v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
 v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
 update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
 return jsonb_build_object('ok',true,'action',p_action,'city_id',p_city_id,'material',v_material,'quest',v_quest,'progress',coalesce((v_quest->>'progress')::integer,0),'amount',v_reward_amount,'kit_used',v_kit_used,'kit_bonus',v_kit_bonus,'reward',v_reward,'progression',v_progression,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_apply_progression(uuid, text, text, text) from public, anon;
grant execute on function public.adventure_world_apply_progression(uuid, text, text, text) to authenticated;


-- Reintroduce the authored Hidden Vein discovery loop in the unified realtime 3D Avventura.
-- Additive JSONB progression only. No legacy saves, profiles, cards or ownership are changed.
create or replace function public.adventure_world_discover_hidden_vein(
 p_session_id uuid,p_city_id text,p_zone_id text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
 v_user uuid:=auth.uid();v_status text;v_world_state jsonb;v_progression jsonb;
 v_veins jsonb;v_vein jsonb;v_materials jsonb;v_quests jsonb;v_quest jsonb;v_pending jsonb;
 v_material text;v_vein_key text;v_count_text text;v_count integer:=0;v_next_count integer:=0;v_amount integer:=0;
 v_kit_text text;v_kit_count integer:=0;v_kit_used boolean:=false;v_kit_bonus integer:=0;
 v_material_text text;v_material_count integer:=0;v_progress_text text;v_quest_progress integer:=0;
 v_revision_text text;v_revision integer:=0;v_next_state jsonb;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 if p_city_id is null or not(p_city_id=any(array['demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato']::text[])) then raise exception 'INVALID_HIDDEN_VEIN_CITY';end if;
 if p_zone_id is null or not(p_zone_id=any(array['prato','bosco','monti','valle']::text[])) then raise exception 'INVALID_HIDDEN_VEIN_ZONE';end if;
 v_material:=case p_city_id
  when 'demone' then 'Braci' when 'robot' then 'Circuiti' when 'natura' then 'Germogli'
  when 'nuvola' then 'Filamenti' when 'umano' then 'Relitti' when 'luce' then 'Cristalli'
  when 'dolce' then 'Zuccheri' when 'marino' then 'Conchiglie' when 'orso' then 'Pelli'
  when 'mago' then 'Rune' when 'salato' then 'Sale' end;
 select status,world_state into v_status,v_world_state from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND';end if;
 if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE';end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_A_SESSION_MEMBER';end if;
 if coalesce(v_world_state->>'city_id','lumequieto') is distinct from p_city_id then raise exception 'AVVENTURA_CITY_MISMATCH';end if;

 v_progression:=v_world_state->'progression';
 if v_progression is null or v_progression='null'::jsonb then v_progression:='{}'::jsonb;end if;
 if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE';end if;
 v_pending:=v_progression->'pending_hidden_vein';
 if v_pending is not null and v_pending<>'null'::jsonb then raise exception 'HIDDEN_VEIN_CHOICE_PENDING';end if;
 v_veins:=v_progression->'hidden_veins';if v_veins is null or v_veins='null'::jsonb then v_veins:='{}'::jsonb;end if;
 v_materials:=v_progression->'materials';if v_materials is null or v_materials='null'::jsonb then v_materials:='{}'::jsonb;end if;
 v_quests:=v_progression->'resident_quests';if v_quests is null or v_quests='null'::jsonb then v_quests:='{}'::jsonb;end if;
 if jsonb_typeof(v_veins) is distinct from 'object' or jsonb_typeof(v_materials) is distinct from 'object' or jsonb_typeof(v_quests) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_COLLECTION';end if;

 v_vein_key:=p_city_id||':'||p_zone_id;
 v_vein:=v_veins->v_vein_key;if v_vein is null then v_vein:='{}'::jsonb;end if;
 if jsonb_typeof(v_vein) is distinct from 'object' then raise exception 'INVALID_HIDDEN_VEIN_PROGRESS';end if;
 v_count_text:=v_vein->>'clue_count';
 if v_count_text is null then v_count:=0;elsif v_count_text !~ '^[0-3]$' then raise exception 'INVALID_HIDDEN_VEIN_COUNT';else v_count:=v_count_text::integer;end if;
 if v_count>=3 then return jsonb_build_object('ok',true,'already_completed',true,'city_id',p_city_id,'zone_id',p_zone_id,'clue_index',3,'amount',0);end if;

 v_kit_text:=v_progression->>'field_kits';
 if v_kit_text is null then v_kit_count:=0;elsif v_kit_text !~ '^[0-3]$' then raise exception 'INVALID_FIELD_KIT_COUNT';else v_kit_count:=v_kit_text::integer;end if;
 -- Preserve the legacy 1/2 alternating discovery payout; a carried field kit adds +3 once.
 v_amount:=1+(v_count%2);
 if v_kit_count>0 then v_kit_count:=v_kit_count-1;v_kit_used:=true;v_kit_bonus:=3;v_amount:=v_amount+v_kit_bonus;end if;
 v_material_text:=v_materials->>v_material;
 if v_material_text is null then v_material_count:=0;elsif v_material_text !~ '^[0-9]{1,6}$' then raise exception 'INVALID_RESIDENT_MATERIAL_COUNT';else v_material_count:=v_material_text::integer;end if;
 if v_material_count>999999-v_amount then raise exception 'RESIDENT_MATERIAL_CAP_REACHED';end if;
 v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(v_material_count+v_amount),true);

 v_next_count:=v_count+1;
 v_vein:=jsonb_build_object('clue_count',v_next_count,'completed',v_next_count>=3,'updated_at',clock_timestamp());
 v_veins:=jsonb_set(v_veins,array[v_vein_key],v_vein,true);
 -- Hidden Vein rewards also advance an accepted resident request for the same faction.
 v_quest:=v_quests->p_city_id;
 if jsonb_typeof(v_quest)='object' and v_quest->>'status'='accepted' and v_quest->>'material'=v_material then
  v_progress_text:=v_quest->>'progress';
  if v_progress_text is null or v_progress_text !~ '^[0-3]$' then raise exception 'INVALID_RESIDENT_QUEST_PROGRESS';end if;
  v_quest_progress:=least(3,v_progress_text::integer+v_amount);
  v_quest:=jsonb_set(v_quest,'{progress}',to_jsonb(v_quest_progress),true);
  v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
 end if;
 if v_next_count=2 then
  v_pending:=jsonb_build_object('key',v_vein_key,'city_id',p_city_id,'zone_id',p_zone_id,'material',v_material,'clue_index',2,'pending_since',clock_timestamp());
  v_progression:=jsonb_set(v_progression,'{pending_hidden_vein}',v_pending,true);
 end if;
 v_progression:=jsonb_set(v_progression,'{hidden_veins}',v_veins,true);
 v_progression:=jsonb_set(v_progression,'{materials}',v_materials,true);
 v_progression:=jsonb_set(v_progression,'{resident_quests}',v_quests,true);
 v_progression:=jsonb_set(v_progression,'{field_kits}',to_jsonb(v_kit_count),true);
 v_revision_text:=v_world_state->>'revision';
 if v_revision_text is not null and v_revision_text~'^[0-9]{1,9}$' then v_revision:=v_revision_text::integer;end if;
 v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
 v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
 update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
 return jsonb_build_object('ok',true,'city_id',p_city_id,'zone_id',p_zone_id,'material',v_material,'clue_index',v_next_count,'amount',v_amount,'kit_used',v_kit_used,'kit_bonus',v_kit_bonus,'quest_progress',v_quest_progress,'choice_pending',v_next_count=2,'progression',v_progression,'world_state',v_next_state);
end;
$$;

create or replace function public.adventure_world_choose_hidden_vein(
 p_session_id uuid,p_choice text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
 v_user uuid:=auth.uid();v_status text;v_world_state jsonb;v_progression jsonb;v_pending jsonb;
 v_veins jsonb;v_vein jsonb;v_materials jsonb;v_quests jsonb;v_quest jsonb;
 v_city_id text;v_zone_id text;v_vein_key text;v_material text;
 v_pending_since_text text;v_pending_since timestamptz;v_amount integer:=0;
 v_material_text text;v_material_count integer:=0;v_progress_text text;v_quest_progress integer:=0;
 v_revision_text text;v_revision integer:=0;v_next_state jsonb;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 if p_choice is null or not(p_choice=any(array['safe','deep','skip']::text[])) then raise exception 'INVALID_HIDDEN_VEIN_CHOICE';end if;
 select status,world_state into v_status,v_world_state from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND';end if;
 if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE';end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_A_SESSION_MEMBER';end if;
 v_progression:=v_world_state->'progression';
 if v_progression is null or v_progression='null'::jsonb then v_progression:='{}'::jsonb;end if;
 if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE';end if;
 v_pending:=v_progression->'pending_hidden_vein';
 if jsonb_typeof(v_pending) is distinct from 'object' then raise exception 'NO_PENDING_HIDDEN_VEIN';end if;
 v_city_id:=v_pending->>'city_id';v_zone_id:=v_pending->>'zone_id';v_vein_key:=v_pending->>'key';
 if v_city_id is null or not(v_city_id=any(array['demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato']::text[])) then raise exception 'INVALID_PENDING_HIDDEN_VEIN_CITY';end if;
 if v_zone_id is null or not(v_zone_id=any(array['prato','bosco','monti','valle']::text[])) then raise exception 'INVALID_PENDING_HIDDEN_VEIN_ZONE';end if;
 if v_vein_key is distinct from v_city_id||':'||v_zone_id then raise exception 'INVALID_PENDING_HIDDEN_VEIN_KEY';end if;
 v_material:=case v_city_id
  when 'demone' then 'Braci' when 'robot' then 'Circuiti' when 'natura' then 'Germogli'
  when 'nuvola' then 'Filamenti' when 'umano' then 'Relitti' when 'luce' then 'Cristalli'
  when 'dolce' then 'Zuccheri' when 'marino' then 'Conchiglie' when 'orso' then 'Pelli'
  when 'mago' then 'Rune' when 'salato' then 'Sale' end;
 if v_pending->>'material' is distinct from v_material then raise exception 'INVALID_PENDING_HIDDEN_VEIN_MATERIAL';end if;
 v_veins:=v_progression->'hidden_veins';if v_veins is null or v_veins='null'::jsonb then v_veins:='{}'::jsonb;end if;
 if jsonb_typeof(v_veins) is distinct from 'object' then raise exception 'INVALID_HIDDEN_VEIN_COLLECTION';end if;
 v_vein:=v_veins->v_vein_key;
 if jsonb_typeof(v_vein) is distinct from 'object' or v_vein->>'clue_count' is distinct from '2' then raise exception 'HIDDEN_VEIN_NOT_READY';end if;
 if p_choice='safe' then v_amount:=1;
 elsif p_choice='deep' then
  v_pending_since_text:=v_pending->>'pending_since';
  if v_pending_since_text is null then raise exception 'INVALID_HIDDEN_VEIN_TIMESTAMP';end if;
  begin v_pending_since:=v_pending_since_text::timestamptz;
  exception when others then raise exception 'INVALID_HIDDEN_VEIN_TIMESTAMP';end;
  if clock_timestamp()<v_pending_since+interval '2 seconds' then raise exception 'VEIN_EXTRACTION_NOT_READY';end if;
  v_amount:=3;
 else v_amount:=0;end if;
 v_materials:=v_progression->'materials';if v_materials is null or v_materials='null'::jsonb then v_materials:='{}'::jsonb;end if;
 v_quests:=v_progression->'resident_quests';if v_quests is null or v_quests='null'::jsonb then v_quests:='{}'::jsonb;end if;
 if jsonb_typeof(v_materials) is distinct from 'object' or jsonb_typeof(v_quests) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_COLLECTION';end if;
 if v_amount>0 then
  v_material_text:=v_materials->>v_material;
  if v_material_text is null then v_material_count:=0;elsif v_material_text !~ '^[0-9]{1,6}$' then raise exception 'INVALID_RESIDENT_MATERIAL_COUNT';else v_material_count:=v_material_text::integer;end if;
  if v_material_count>999999-v_amount then raise exception 'RESIDENT_MATERIAL_CAP_REACHED';end if;
  v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(v_material_count+v_amount),true);
 end if;
 v_quest:=v_quests->v_city_id;
 if v_amount>0 and jsonb_typeof(v_quest)='object' and v_quest->>'status'='accepted' and v_quest->>'material'=v_material then
  v_progress_text:=v_quest->>'progress';
  if v_progress_text is null or v_progress_text !~ '^[0-3]$' then raise exception 'INVALID_RESIDENT_QUEST_PROGRESS';end if;
  v_quest_progress:=least(3,v_progress_text::integer+v_amount);
  v_quest:=jsonb_set(v_quest,'{progress}',to_jsonb(v_quest_progress),true);
  v_quests:=jsonb_set(v_quests,array[v_city_id],v_quest,true);
 end if;
 v_progression:=v_progression-'pending_hidden_vein';
 v_progression:=jsonb_set(v_progression,'{materials}',v_materials,true);
 v_progression:=jsonb_set(v_progression,'{resident_quests}',v_quests,true);
 v_revision_text:=v_world_state->>'revision';
 if v_revision_text is not null and v_revision_text~'^[0-9]{1,9}$' then v_revision:=v_revision_text::integer;end if;
 v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
 v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
 update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
 return jsonb_build_object('ok',true,'choice',p_choice,'city_id',v_city_id,'zone_id',v_zone_id,'material',v_material,'amount',v_amount,'quest_progress',v_quest_progress,'progression',v_progression,'world_state',v_next_state);
end;
$$;

revoke all on function public.adventure_world_discover_hidden_vein(uuid,text,text) from public, anon;
grant execute on function public.adventure_world_discover_hidden_vein(uuid,text,text) to authenticated;
revoke all on function public.adventure_world_choose_hidden_vein(uuid,text) from public, anon;
grant execute on function public.adventure_world_choose_hidden_vein(uuid,text) to authenticated;


notify pgrst, 'reload schema';


-- ===== Create Lumequieto chapter progression RPC =====

-- Persist Lumequieto chapter navigation in the shared Avventura session.
-- Additive JSONB progression only; existing player, card and ownership data is untouched.
create or replace function public.adventure_world_advance_lumequieto_stage(
  p_session_id uuid, p_expected_stage integer, p_next_stage integer
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid(); v_status text; v_world_state jsonb;
  v_progression jsonb; v_dungeon jsonb; v_stage integer:=0;
  v_revision integer:=0; v_next_state jsonb;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_expected_stage is null or p_next_stage is null
     or p_expected_stage not between 0 and 2 or p_next_stage<>p_expected_stage+1 then
    raise exception 'INVALID_LUMEQUIETO_STAGE_TRANSITION';
  end if;
  select status,world_state into v_status,v_world_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world_state->>'city_id','lumequieto')<>'lumequieto' then raise exception 'AVVENTURA_CITY_MISMATCH'; end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_dungeon:=coalesce(v_progression->'lumequieto_dungeon','{}'::jsonb);
  if jsonb_typeof(v_dungeon) is distinct from 'object' or coalesce(v_dungeon->>'stage','0') !~ '^[0-3]$' then
    raise exception 'INVALID_LUMEQUIETO_DUNGEON_STATE';
  end if;
  v_stage:=coalesce((v_dungeon->>'stage')::integer,0);
  if v_stage<>p_expected_stage then raise exception 'LUMEQUIETO_STAGE_CONFLICT'; end if;
  v_dungeon:=jsonb_set(v_dungeon,'{stage}',to_jsonb(p_next_stage),true);
  v_dungeon:=jsonb_set(v_dungeon,'{updated_at}',to_jsonb(clock_timestamp()),true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_dungeon}',v_dungeon,true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'stage',p_next_stage,'dungeon',v_dungeon,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_advance_lumequieto_stage(uuid,integer,integer) from public,anon;
grant execute on function public.adventure_world_advance_lumequieto_stage(uuid,integer,integer) to authenticated;


-- ===== Create Lumequieto authored exploration and clue event RPC =====

-- Persist authored Lumequieto exploration and clue flags in the shared session.
-- This migration is additive and never touches player inventories, cards or legacy saves.
create or replace function public.adventure_world_record_lumequieto_event(
  p_session_id uuid, p_event_type text, p_stage integer, p_event_id text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid(); v_status text; v_world_state jsonb;
  v_progression jsonb; v_dungeon jsonb; v_stage integer:=0;
  v_key text; v_values jsonb; v_next_state jsonb; v_revision integer:=0;
  v_allowed boolean:=false; v_already boolean:=false;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_event_type is null or p_event_type not in ('explore','clue') or p_stage is null or p_stage not between 0 and 3 then
    raise exception 'INVALID_LUMEQUIETO_EVENT';
  end if;
  if p_event_id is null or length(p_event_id)>80 then raise exception 'INVALID_LUMEQUIETO_EVENT'; end if;
  if p_event_type='explore' then
    v_allowed:=case p_stage
      when 0 then p_event_id in ('Piazza','Sentiero delle Lanterne')
      when 1 then p_event_id in ('Bosco','Radura dei Sussurri')
      when 2 then p_event_id in ('Archivio','Sala delle Rune')
      when 3 then p_event_id in ('Sala del Sigillo','Cerchio Vivente')
      else false end;
  else
    v_allowed:=case p_stage
      when 0 then p_event_id in ('lanternKeeper','townGuide')
      when 1 then p_event_id='cartographer'
      when 2 then p_event_id='archivist'
      when 3 then p_event_id='sealWatcher'
      else false end;
  end if;
  if not v_allowed then raise exception 'UNKNOWN_LUMEQUIETO_EVENT'; end if;

  select status,world_state into v_status,v_world_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world_state->>'city_id','lumequieto')<>'lumequieto' then raise exception 'AVVENTURA_CITY_MISMATCH'; end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_dungeon:=coalesce(v_progression->'lumequieto_dungeon','{}'::jsonb);
  if jsonb_typeof(v_dungeon) is distinct from 'object' or coalesce(v_dungeon->>'stage','0') !~ '^[0-3]$' then
    raise exception 'INVALID_LUMEQUIETO_DUNGEON_STATE';
  end if;
  v_stage:=coalesce((v_dungeon->>'stage')::integer,0);
  if v_stage<>p_stage then raise exception 'LUMEQUIETO_STAGE_CONFLICT'; end if;
  v_key:=case when p_event_type='explore' then 'explored' else 'clues' end;
  v_values:=coalesce(v_dungeon->v_key,'[]'::jsonb);
  if jsonb_typeof(v_values) is distinct from 'array' then raise exception 'INVALID_LUMEQUIETO_EVENT_STATE'; end if;
  v_already:=v_values ? p_event_id;
  if not v_already then v_values:=v_values || jsonb_build_array(p_event_id); end if;
  v_dungeon:=jsonb_set(v_dungeon,array[v_key],v_values,true);
  v_dungeon:=jsonb_set(v_dungeon,'{updated_at}',to_jsonb(clock_timestamp()),true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_dungeon}',v_dungeon,true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'event_type',p_event_type,'event_id',p_event_id,
    'already_recorded',v_already,'dungeon',v_dungeon,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_record_lumequieto_event(uuid,text,integer,text) from public,anon;
grant execute on function public.adventure_world_record_lumequieto_event(uuid,text,integer,text) to authenticated;

-- The first authored chapter gate requires exploration and both plaza residents' clues.
create or replace function public.adventure_world_advance_lumequieto_stage(
  p_session_id uuid, p_expected_stage integer, p_next_stage integer
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid(); v_status text; v_world_state jsonb;
  v_progression jsonb; v_dungeon jsonb; v_stage integer:=0;
  v_revision integer:=0; v_next_state jsonb;
  v_explored jsonb; v_clues jsonb;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_expected_stage is null or p_next_stage is null
     or p_expected_stage not between 0 and 2 or p_next_stage<>p_expected_stage+1 then
    raise exception 'INVALID_LUMEQUIETO_STAGE_TRANSITION';
  end if;
  select status,world_state into v_status,v_world_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world_state->>'city_id','lumequieto')<>'lumequieto' then raise exception 'AVVENTURA_CITY_MISMATCH'; end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_dungeon:=coalesce(v_progression->'lumequieto_dungeon','{}'::jsonb);
  if jsonb_typeof(v_dungeon) is distinct from 'object' or coalesce(v_dungeon->>'stage','0') !~ '^[0-3]$' then
    raise exception 'INVALID_LUMEQUIETO_DUNGEON_STATE';
  end if;
  v_stage:=coalesce((v_dungeon->>'stage')::integer,0);
  if v_stage<>p_expected_stage then raise exception 'LUMEQUIETO_STAGE_CONFLICT'; end if;
  if p_expected_stage=0 then
    v_explored:=coalesce(v_dungeon->'explored','[]'::jsonb);
    v_clues:=coalesce(v_dungeon->'clues','[]'::jsonb);
    if jsonb_typeof(v_explored) is distinct from 'array' then
      raise exception 'INVALID_LUMEQUIETO_EXPLORATION_STATE';
    end if;
    if jsonb_array_length(v_explored)=0 then raise exception 'LUMEQUIETO_PLAZA_REQUIREMENTS_NOT_MET'; end if;
    if jsonb_typeof(v_clues) is distinct from 'array' then
      raise exception 'INVALID_LUMEQUIETO_CLUE_STATE';
    end if;
    if not (v_clues ? 'lanternKeeper') or not (v_clues ? 'townGuide') then
      raise exception 'LUMEQUIETO_PLAZA_REQUIREMENTS_NOT_MET';
    end if;
  end if;
  v_dungeon:=jsonb_set(v_dungeon,'{stage}',to_jsonb(p_next_stage),true);
  v_dungeon:=jsonb_set(v_dungeon,'{updated_at}',to_jsonb(clock_timestamp()),true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_dungeon}',v_dungeon,true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'stage',p_next_stage,'dungeon',v_dungeon,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_advance_lumequieto_stage(uuid,integer,integer) from public,anon;
grant execute on function public.adventure_world_advance_lumequieto_stage(uuid,integer,integer) to authenticated;


-- ===== Reapply the final server-authoritative Lumequieto gate checks =====

-- Enforce the authored forest/archive gates on the server, not only in the 3D client.
-- Additive replacement of the existing RPC; no player/card/inventory rows are changed.
create or replace function public.adventure_world_advance_lumequieto_stage(
  p_session_id uuid, p_expected_stage integer, p_next_stage integer
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid(); v_status text; v_world_state jsonb;
  v_progression jsonb; v_dungeon jsonb; v_stage integer:=0;
  v_revision integer:=0; v_next_state jsonb;
  v_explored jsonb; v_clues jsonb; v_required_clue text;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_expected_stage is null or p_next_stage is null
     or p_expected_stage not between 0 and 2 or p_next_stage<>p_expected_stage+1 then
    raise exception 'INVALID_LUMEQUIETO_STAGE_TRANSITION';
  end if;
  select status,world_state into v_status,v_world_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world_state->>'city_id','lumequieto')<>'lumequieto' then raise exception 'AVVENTURA_CITY_MISMATCH'; end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_dungeon:=coalesce(v_progression->'lumequieto_dungeon','{}'::jsonb);
  if jsonb_typeof(v_dungeon) is distinct from 'object' or coalesce(v_dungeon->>'stage','0') !~ '^[0-3]$' then
    raise exception 'INVALID_LUMEQUIETO_DUNGEON_STATE';
  end if;
  v_stage:=coalesce((v_dungeon->>'stage')::integer,0);
  if v_stage<>p_expected_stage then raise exception 'LUMEQUIETO_STAGE_CONFLICT'; end if;

  v_explored:=coalesce(v_dungeon->'explored','[]'::jsonb);
  v_clues:=coalesce(v_dungeon->'clues','[]'::jsonb);
  if jsonb_typeof(v_explored) is distinct from 'array' then raise exception 'INVALID_LUMEQUIETO_EXPLORATION_STATE'; end if;
  if jsonb_typeof(v_clues) is distinct from 'array' then raise exception 'INVALID_LUMEQUIETO_CLUE_STATE'; end if;

  if p_expected_stage=0 then
    if jsonb_array_length(v_explored)=0
       or not (v_clues ? 'lanternKeeper')
       or not (v_clues ? 'townGuide') then
      raise exception 'LUMEQUIETO_PLAZA_REQUIREMENTS_NOT_MET';
    end if;
  elsif p_expected_stage=1 then
    v_required_clue:='cartographer';
    -- Exploration is cumulative; require a forest-specific marker, not a plaza visit.
    if not (v_explored ? 'Bosco' or v_explored ? 'Radura dei Sussurri')
       or not (v_clues ? v_required_clue) then
      raise exception 'LUMEQUIETO_FOREST_REQUIREMENTS_NOT_MET';
    end if;
  elsif p_expected_stage=2 then
    v_required_clue:='archivist';
    -- Do not let an earlier plaza/forest visit satisfy the archive chapter.
    if not (v_explored ? 'Archivio' or v_explored ? 'Sala delle Rune')
       or not (v_clues ? v_required_clue) then
      raise exception 'LUMEQUIETO_ARCHIVE_REQUIREMENTS_NOT_MET';
    end if;
  end if;

  v_dungeon:=jsonb_set(v_dungeon,'{stage}',to_jsonb(p_next_stage),true);
  v_dungeon:=jsonb_set(v_dungeon,'{updated_at}',to_jsonb(clock_timestamp()),true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_dungeon}',v_dungeon,true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'stage',p_next_stage,'dungeon',v_dungeon,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_advance_lumequieto_stage(uuid,integer,integer) from public,anon;
grant execute on function public.adventure_world_advance_lumequieto_stage(uuid,integer,integer) to authenticated;


-- ===== Extend the shared one-time city chest to all fourteen destinations =====

-- One-time, session-shared faction city chests for the unified realtime Avventura.
-- Additive JSONB progression only; never touches profiles, cards, album or ownership.
create or replace function public.adventure_world_claim_city_treasure(
 p_session_id uuid,p_city_id text,p_treasure_id text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
 v_user uuid:=auth.uid();v_status text;v_world_state jsonb;v_progression jsonb;
 v_claimed jsonb;v_materials jsonb;v_quests jsonb;v_quest jsonb;
 v_material text;v_count_text text;v_count integer:=0;v_progress_text text;v_quest_progress integer:=0;
 v_revision_text text;v_revision integer:=0;v_next_state jsonb;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 if p_city_id is null or not(p_city_id=any(array['demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato','lumequieto','arabnite','amargenta']::text[])) then raise exception 'INVALID_TREASURE_CITY';end if;
 if p_treasure_id is distinct from p_city_id||'-city-chest' then raise exception 'INVALID_TREASURE_ID';end if;
 v_material:=case p_city_id
  when 'demone' then 'Braci' when 'robot' then 'Circuiti' when 'natura' then 'Germogli'
  when 'nuvola' then 'Filamenti' when 'umano' then 'Relitti' when 'luce' then 'Cristalli'
  when 'dolce' then 'Zuccheri' when 'marino' then 'Conchiglie' when 'orso' then 'Pelli'
  when 'mago' then 'Rune' when 'salato' then 'Sale'
  when 'lumequieto' then 'Lanterne' when 'arabnite' then 'Caramelle' when 'amargenta' then 'Chicchi' end;
 select status,world_state into v_status,v_world_state
 from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND';end if;
 if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE';end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_A_SESSION_MEMBER';end if;
 if coalesce(v_world_state->>'city_id','lumequieto') is distinct from p_city_id then raise exception 'AVVENTURA_CITY_MISMATCH';end if;
 v_progression:=v_world_state->'progression';
 if v_progression is null or v_progression='null'::jsonb then v_progression:='{}'::jsonb;end if;
 if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE';end if;
 v_claimed:=v_progression->'treasures';if v_claimed is null or v_claimed='null'::jsonb then v_claimed:='{}'::jsonb;end if;
 v_materials:=v_progression->'materials';if v_materials is null or v_materials='null'::jsonb then v_materials:='{}'::jsonb;end if;
 v_quests:=v_progression->'resident_quests';if v_quests is null or v_quests='null'::jsonb then v_quests:='{}'::jsonb;end if;
 if jsonb_typeof(v_claimed) is distinct from 'object' or jsonb_typeof(v_materials) is distinct from 'object' or jsonb_typeof(v_quests) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_COLLECTION';end if;
 if v_claimed ? p_treasure_id then
  return jsonb_build_object('ok',true,'already_claimed',true,'city_id',p_city_id,'treasure_id',p_treasure_id,'material',v_material,'amount',0);
 end if;
 v_count_text:=v_materials->>v_material;
 if v_count_text is null then v_count:=0;elsif v_count_text !~ '^[0-9]{1,6}$' then raise exception 'INVALID_RESIDENT_MATERIAL_COUNT';else v_count:=v_count_text::integer;end if;
 if v_count>999997 then raise exception 'RESIDENT_MATERIAL_CAP_REACHED';end if;
 v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(v_count+2),true);
 v_claimed:=jsonb_set(v_claimed,array[p_treasure_id],jsonb_build_object('claimed_at',clock_timestamp(),'material',v_material,'amount',2),true);
 v_quest:=v_quests->p_city_id;
 if jsonb_typeof(v_quest)='object' and v_quest->>'status'='accepted' and v_quest->>'material'=v_material then
  v_progress_text:=v_quest->>'progress';
  if v_progress_text is null or v_progress_text !~ '^[0-3]$' then raise exception 'INVALID_RESIDENT_QUEST_PROGRESS';end if;
  v_quest_progress:=least(3,v_progress_text::integer+2);
  v_quest:=jsonb_set(v_quest,'{progress}',to_jsonb(v_quest_progress),true);
  v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
 end if;
 v_progression:=jsonb_set(v_progression,'{treasures}',v_claimed,true);
 v_progression:=jsonb_set(v_progression,'{materials}',v_materials,true);
 v_progression:=jsonb_set(v_progression,'{resident_quests}',v_quests,true);
 v_revision_text:=v_world_state->>'revision';
 if v_revision_text is not null and v_revision_text~'^[0-9]{1,9}$' then v_revision:=v_revision_text::integer;end if;
 v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
 v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
 update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
 return jsonb_build_object('ok',true,'city_id',p_city_id,'treasure_id',p_treasure_id,'material',v_material,'amount',2,'quest_progress',v_quest_progress,'progression',v_progression,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_claim_city_treasure(uuid,text,text) from public,anon;
grant execute on function public.adventure_world_claim_city_treasure(uuid,text,text) to authenticated;

-- Reload PostgREST after every RPC replacement in this reconciliation migration.
notify pgrst, 'reload schema';

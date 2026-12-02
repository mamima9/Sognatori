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

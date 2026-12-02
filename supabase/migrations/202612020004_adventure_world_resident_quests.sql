-- Shared, server-authoritative resident quests and faction resource pickups for unified Avventura.
-- Additive only: preserves legacy saves, player inventories, card ownership and existing session rows.
create or replace function public.adventure_world_resident_material(p_city_id text)
returns text language sql immutable parallel safe set search_path=public,pg_temp as $$
 select case p_city_id when 'natura' then 'Germogli' when 'demone' then 'Braci' when 'robot' then 'Circuiti' when 'nuvola' then 'Filamenti' when 'umano' then 'Relitti' when 'luce' then 'Cristalli' when 'dolce' then 'Zuccheri' when 'marino' then 'Conchiglie' when 'orso' then 'Pelli' when 'mago' then 'Rune' when 'salato' then 'Sale' else null end
$$;
create or replace function public.adventure_world_valid_resident_source(p_city_id text,p_source_id text)
returns boolean language sql immutable parallel safe set search_path=public,pg_temp as $$
 select public.adventure_world_resident_material(p_city_id) is not null and p_source_id=any(array[p_city_id||'-vein-01',p_city_id||'-vein-02',p_city_id||'-vein-03',p_city_id||'-vein-04',p_city_id||'-vein-05']::text[])
$$;
create or replace function public.adventure_world_resident_quest_action(p_session_id uuid,p_city_id text,p_action text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 v_user uuid:=auth.uid(); v_session public.adventure_world_sessions%rowtype; v_material text; v_progression jsonb; v_quests jsonb; v_quest jsonb; v_materials jsonb; v_field_kits integer; v_material_count integer; v_progress integer; v_revision integer; v_reward jsonb:='{}'::jsonb; v_next_progression jsonb; v_next_world_state jsonb;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_action is null or p_action not in ('accept','complete') then raise exception 'INVALID_QUEST_ACTION'; end if;
 v_material:=public.adventure_world_resident_material(p_city_id); if v_material is null then raise exception 'INVALID_RESIDENT_CITY'; end if;
 select * into v_session from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND'; end if;
 if v_session.status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_SESSION_MEMBER'; end if;
 if v_session.world_state->>'city_id' is distinct from p_city_id then raise exception 'RESIDENT_NOT_IN_CURRENT_CITY'; end if;
 v_progression:=case when jsonb_typeof(v_session.world_state->'progression')='object' then v_session.world_state->'progression' else '{}'::jsonb end;
 v_quests:=case when jsonb_typeof(v_progression->'resident_quests')='object' then v_progression->'resident_quests' else '{}'::jsonb end;
 v_quest:=v_quests->p_city_id;
 if p_action='accept' then
  if v_quest->>'status' in ('accepted','completed') then return jsonb_build_object('ok',true,'already_started',true,'quest',v_quest,'progression',v_progression); end if;
  v_quest:=jsonb_build_object('status','accepted','progress',0,'target',3,'material',v_material);
  v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
  v_next_progression:=v_progression||jsonb_build_object('schema_version',1,'resident_quests',v_quests);
  v_revision:=case when coalesce(v_progression->>'revision','')~'^[0-9]{1,9}$' then (v_progression->>'revision')::integer else 0 end;
  v_next_progression:=jsonb_set(v_next_progression,'{revision}',to_jsonb(v_revision+1),true);
  v_next_world_state:=jsonb_set(v_session.world_state,'{progression}',v_next_progression,true);
  update public.adventure_world_sessions set world_state=v_next_world_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'action','accept','quest',v_quest,'progression',v_next_progression);
 end if;
 if v_quest->>'status'='completed' then return jsonb_build_object('ok',true,'already_completed',true,'quest',v_quest,'progression',v_progression); end if;
 if v_quest->>'status' is distinct from 'accepted' then raise exception 'QUEST_NOT_ACCEPTED'; end if;
 v_progress:=case when coalesce(v_quest->>'progress','')~'^[0-9]{1,2}$' then least(3,(v_quest->>'progress')::integer) else 0 end;
 if v_progress<3 then raise exception 'QUEST_NOT_READY'; end if;
 v_materials:=case when jsonb_typeof(v_progression->'materials')='object' then v_progression->'materials' else '{}'::jsonb end;
 v_field_kits:=case when coalesce(v_progression->>'field_kits','')~'^[0-9]{1,2}$' then least(3,(v_progression->>'field_kits')::integer) else 0 end;
 if v_field_kits<3 then v_field_kits:=v_field_kits+1; v_reward:=jsonb_build_object('type','field_kit','field_kits',v_field_kits);
 else
  v_material_count:=case when coalesce(v_materials->>v_material,'')~'^[0-9]{1,6}$' then least(9999,(v_materials->>v_material)::integer) else 0 end;
  v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(least(9999,v_material_count+3)),true);
  v_reward:=jsonb_build_object('type','materials','material',v_material,'amount',3);
 end if;
 v_quest:=jsonb_build_object('status','completed','progress',3,'target',3,'material',v_material);
 v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
 v_next_progression:=v_progression||jsonb_build_object('schema_version',1,'resident_quests',v_quests,'materials',v_materials,'field_kits',v_field_kits);
 v_revision:=case when coalesce(v_progression->>'revision','')~'^[0-9]{1,9}$' then (v_progression->>'revision')::integer else 0 end;
 v_next_progression:=jsonb_set(v_next_progression,'{revision}',to_jsonb(v_revision+1),true);
 v_next_world_state:=jsonb_set(v_session.world_state,'{progression}',v_next_progression,true);
 update public.adventure_world_sessions set world_state=v_next_world_state,updated_at=clock_timestamp() where id=p_session_id;
 return jsonb_build_object('ok',true,'action','complete','quest',v_quest,'reward',v_reward,'progression',v_next_progression);
end $$;
create or replace function public.adventure_world_collect_faction_material(p_session_id uuid,p_city_id text,p_source_id text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 v_user uuid:=auth.uid(); v_session public.adventure_world_sessions%rowtype; v_material text; v_progression jsonb; v_quests jsonb; v_quest jsonb; v_materials jsonb; v_sources jsonb; v_city_sources jsonb; v_field_kits integer; v_material_count integer; v_progress integer; v_amount integer:=1; v_kit_used boolean:=false; v_revision integer; v_next_progression jsonb; v_next_world_state jsonb;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 v_material:=public.adventure_world_resident_material(p_city_id);
 if v_material is null or not public.adventure_world_valid_resident_source(p_city_id,p_source_id) then raise exception 'INVALID_RESOURCE_SOURCE'; end if;
 select * into v_session from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND'; end if;
 if v_session.status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_SESSION_MEMBER'; end if;
 if v_session.world_state->>'city_id' is distinct from p_city_id then raise exception 'RESOURCE_NOT_IN_CURRENT_CITY'; end if;
 v_progression:=case when jsonb_typeof(v_session.world_state->'progression')='object' then v_session.world_state->'progression' else '{}'::jsonb end;
 v_sources:=case when jsonb_typeof(v_progression->'collected_sources')='object' then v_progression->'collected_sources' else '{}'::jsonb end;
 v_city_sources:=case when jsonb_typeof(v_sources->p_city_id)='array' then v_sources->p_city_id else '[]'::jsonb end;
 v_quests:=case when jsonb_typeof(v_progression->'resident_quests')='object' then v_progression->'resident_quests' else '{}'::jsonb end;
 v_quest:=v_quests->p_city_id;
 if v_quest->>'status' is distinct from 'accepted' and v_quest->>'status' is distinct from 'completed' then raise exception 'RESIDENT_QUEST_REQUIRED'; end if;
 if exists(select 1 from jsonb_array_elements_text(v_city_sources) as source(value) where source.value=p_source_id) then
  return jsonb_build_object('ok',true,'collected',false,'already_collected',true,'source_id',p_source_id,'progression',v_progression);
 end if;
 v_field_kits:=case when coalesce(v_progression->>'field_kits','')~'^[0-9]{1,2}$' then least(3,(v_progression->>'field_kits')::integer) else 0 end;
 if v_field_kits>0 then v_field_kits:=v_field_kits-1; v_amount:=4; v_kit_used:=true; end if;
 v_materials:=case when jsonb_typeof(v_progression->'materials')='object' then v_progression->'materials' else '{}'::jsonb end;
 v_material_count:=case when coalesce(v_materials->>v_material,'')~'^[0-9]{1,6}$' then least(9999,(v_materials->>v_material)::integer) else 0 end;
 v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(least(9999,v_material_count+v_amount)),true);
 if v_quest->>'status'='accepted' and v_quest->>'material'=v_material then
  v_progress:=case when coalesce(v_quest->>'progress','')~'^[0-9]{1,2}$' then least(3,(v_quest->>'progress')::integer) else 0 end;
  v_progress:=least(3,v_progress+v_amount);
  v_quest:=jsonb_build_object('status','accepted','progress',v_progress,'target',3,'material',v_material);
  v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
 end if;
 v_sources:=jsonb_set(v_sources,array[p_city_id],v_city_sources||jsonb_build_array(p_source_id),true);
 v_revision:=case when coalesce(v_progression->>'revision','')~'^[0-9]{1,9}$' then (v_progression->>'revision')::integer else 0 end;
 v_next_progression:=v_progression||jsonb_build_object('schema_version',1,'revision',v_revision+1,'resident_quests',v_quests,'materials',v_materials,'field_kits',v_field_kits,'collected_sources',v_sources);
 v_next_world_state:=jsonb_set(v_session.world_state,'{progression}',v_next_progression,true);
 update public.adventure_world_sessions set world_state=v_next_world_state,updated_at=clock_timestamp() where id=p_session_id;
 return jsonb_build_object('ok',true,'collected',true,'already_collected',false,'source_id',p_source_id,'material',v_material,'amount',v_amount,'field_kit_used',v_kit_used,'quest_progress',case when v_quest->>'status'='accepted' then v_quest->'progress' else null end,'progression',v_next_progression);
end $$;
create or replace function public.adventure_world_craft_field_kit(p_session_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 v_user uuid:=auth.uid(); v_session public.adventure_world_sessions%rowtype; v_progression jsonb; v_materials jsonb; v_field_kits integer; v_material text; v_count integer; v_spend integer; v_remaining integer:=3; v_revision integer; v_next_progression jsonb; v_next_world_state jsonb;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_session from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND'; end if;
 if v_session.status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_SESSION_MEMBER'; end if;
 v_progression:=case when jsonb_typeof(v_session.world_state->'progression')='object' then v_session.world_state->'progression' else '{}'::jsonb end;
 v_field_kits:=case when coalesce(v_progression->>'field_kits','')~'^[0-9]{1,2}$' then least(3,(v_progression->>'field_kits')::integer) else 0 end;
 if v_field_kits>=3 then raise exception 'FIELD_KIT_LIMIT_REACHED'; end if;
 v_materials:=case when jsonb_typeof(v_progression->'materials')='object' then v_progression->'materials' else '{}'::jsonb end;
 foreach v_material in array array['Germogli','Braci','Circuiti','Filamenti','Relitti','Cristalli','Zuccheri','Conchiglie','Pelli','Rune','Sale'] loop
  v_count:=case when coalesce(v_materials->>v_material,'')~'^[0-9]{1,6}$' then least(9999,(v_materials->>v_material)::integer) else 0 end;
  v_spend:=least(v_count,v_remaining);
  if v_spend>0 then
   v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(v_count-v_spend),true);
   if v_count-v_spend=0 then v_materials:=v_materials-v_material; end if;
   v_remaining:=v_remaining-v_spend;
  end if;
  exit when v_remaining=0;
 end loop;
 if v_remaining>0 then raise exception 'NOT_ENOUGH_FACTION_MATERIALS'; end if;
 v_field_kits:=v_field_kits+1;
 v_revision:=case when coalesce(v_progression->>'revision','')~'^[0-9]{1,9}$' then (v_progression->>'revision')::integer else 0 end;
 v_next_progression:=v_progression||jsonb_build_object('schema_version',1,'revision',v_revision+1,'materials',v_materials,'field_kits',v_field_kits);
 v_next_world_state:=jsonb_set(v_session.world_state,'{progression}',v_next_progression,true);
 update public.adventure_world_sessions set world_state=v_next_world_state,updated_at=clock_timestamp() where id=p_session_id;
 return jsonb_build_object('ok',true,'crafted',true,'field_kits',v_field_kits,'materials',v_materials,'progression',v_next_progression);
end $$;
revoke all on function public.adventure_world_resident_material(text) from public,anon;
revoke all on function public.adventure_world_valid_resident_source(text,text) from public,anon;
revoke all on function public.adventure_world_resident_quest_action(uuid,text,text) from public,anon;
revoke all on function public.adventure_world_collect_faction_material(uuid,text,text) from public,anon;
revoke all on function public.adventure_world_craft_field_kit(uuid) from public,anon;
grant execute on function public.adventure_world_resident_material(text) to authenticated;
grant execute on function public.adventure_world_valid_resident_source(text,text) to authenticated;
grant execute on function public.adventure_world_resident_quest_action(uuid,text,text) to authenticated;
grant execute on function public.adventure_world_collect_faction_material(uuid,text,text) to authenticated;
grant execute on function public.adventure_world_craft_field_kit(uuid) to authenticated;

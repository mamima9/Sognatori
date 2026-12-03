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
 if p_city_id is null or not(p_city_id=any(array['demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato']::text[])) then raise exception 'INVALID_TREASURE_CITY';end if;
 if p_treasure_id is distinct from p_city_id||'-city-chest' then raise exception 'INVALID_TREASURE_ID';end if;
 v_material:=case p_city_id
  when 'demone' then 'Braci' when 'robot' then 'Circuiti' when 'natura' then 'Germogli'
  when 'nuvola' then 'Filamenti' when 'umano' then 'Relitti' when 'luce' then 'Cristalli'
  when 'dolce' then 'Zuccheri' when 'marino' then 'Conchiglie' when 'orso' then 'Pelli'
  when 'mago' then 'Rune' when 'salato' then 'Sale' end;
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

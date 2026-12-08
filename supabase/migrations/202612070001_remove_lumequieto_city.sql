-- Remove Lumequieto from the playable Avventura city set.
-- Historical Lumequieto progression remains stored, but all active sessions are
-- moved to Braciombra and the RPCs no longer accept Lumequieto as a destination.

create or replace function public.adventure_world_set_city(
  p_session_id uuid,
  p_city_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_host uuid;
  v_status text;
  v_current_state jsonb;
  v_next_state jsonb;
  v_user_email text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_city_id is null or p_city_id <> all (array[
    'demone','robot','natura','nuvola','umano','luce',
    'dolce','marino','orso','mago','salato','arabnite','amargenta'
  ]::text[]) then
    raise exception 'Invalid Avventura city';
  end if;

  select host_id, status, world_state
    into v_host, v_status, v_current_state
  from public.adventure_world_sessions
  where id = p_session_id
  for update;

  if not found then raise exception 'Session not found'; end if;
  if v_host is distinct from v_user then raise exception 'Only the host can change city'; end if;
  if v_status is distinct from 'playing' then raise exception 'Session is not active'; end if;

  if p_city_id in ('arabnite', 'amargenta') then
    select lower(email) into v_user_email from auth.users where id = v_user;
    if v_user_email is distinct from 'bibitoeuro@gmail.com' then
      raise exception 'This city is privately sealed';
    end if;
  end if;

  v_next_state := coalesce(v_current_state, '{}'::jsonb) || jsonb_build_object(
    'city_id', p_city_id,
    'city_updated_at', clock_timestamp(),
    'revision', (
      case
        when coalesce(v_current_state->>'revision', '') ~ '^[0-9]{1,9}$'
          then (v_current_state->>'revision')::integer
        else 0
      end
    ) + 1
  );

  update public.adventure_world_sessions
  set world_state = v_next_state,
      updated_at = clock_timestamp()
  where id = p_session_id;

  update public.adventure_world_players
  set position = jsonb_build_object('x', 0, 'y', 0, 'z', 3, 'yaw', 0),
      position_updated_at = clock_timestamp(),
      last_seen = clock_timestamp()
  where session_id = p_session_id;

  return v_next_state;
end
$$;

revoke all on function public.adventure_world_set_city(uuid, text) from public, anon;
grant execute on function public.adventure_world_set_city(uuid, text) to authenticated;

create or replace function public.adventure_world_claim_city_activity(
  p_session_id uuid, p_city_id text, p_answer_index integer
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  v_status text;
  v_world_state jsonb;
  v_progression jsonb;
  v_claims jsonb;
  v_expected integer;
  v_marks integer:=0;
  v_revision integer:=0;
  v_next_state jsonb;
  v_activity_id text;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_city_id is null or p_city_id not in (
    'demone','robot','natura','nuvola','umano','luce',
    'dolce','marino','orso','mago','salato','arabnite','amargenta'
  ) then raise exception 'INVALID_CITY_ACTIVITY';
  end if;
  if p_answer_index is null or p_answer_index not between 0 and 2 then raise exception 'INVALID_CITY_ACTIVITY_ANSWER'; end if;
  v_expected:=case p_city_id
    when 'demone' then 0 when 'robot' then 2 when 'natura' then 0
    when 'nuvola' then 1 when 'umano' then 2 when 'luce' then 0
    when 'dolce' then 1 when 'marino' then 2 when 'orso' then 0
    when 'mago' then 1 when 'salato' then 2 when 'arabnite' then 0
    when 'amargenta' then 1
  end;
  v_activity_id:=case p_city_id
    when 'demone' then 'first-spark' when 'robot' then 'prime-core'
    when 'natura' then 'great-seed' when 'nuvola' then 'great-wind-bell'
    when 'umano' then 'possibility-theatre' when 'luce' then 'dawn-obelisk'
    when 'dolce' then 'sugar-heart' when 'marino' then 'tide-fountain'
    when 'orso' then 'claw-monument' when 'mago' then 'ether-gate'
    when 'salato' then 'salt-cathedral' when 'arabnite' then 'jar-gallery'
    when 'amargenta' then 'coffee-roastery'
  end;
  select status,world_state into v_status,v_world_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world_state->>'city_id','demone') is distinct from p_city_id then raise exception 'AVVENTURA_CITY_MISMATCH'; end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_claims:=coalesce(v_progression->'city_activity_claims','{}'::jsonb);
  if jsonb_typeof(v_claims) is distinct from 'object' then raise exception 'INVALID_CITY_ACTIVITY_CLAIMS'; end if;
  if v_claims ? p_city_id then
    return jsonb_build_object('ok',true,'correct',true,'already_claimed',true,'city_id',p_city_id,'activity_id',v_activity_id,'marks',coalesce((v_progression->>'city_activity_marks')::integer,0));
  end if;
  if p_answer_index<>v_expected then
    return jsonb_build_object('ok',true,'correct',false,'already_claimed',false,'city_id',p_city_id);
  end if;
  if coalesce(v_progression->>'city_activity_marks','')='' then v_marks:=0;
  elsif v_progression->>'city_activity_marks' !~ '^[0-9]{1,6}$' then raise exception 'INVALID_CITY_ACTIVITY_MARKS';
  else v_marks:=(v_progression->>'city_activity_marks')::integer; end if;
  if v_marks>=999999 then raise exception 'CITY_ACTIVITY_MARK_CAP_REACHED'; end if;
  v_claims:=jsonb_set(v_claims,array[p_city_id],jsonb_build_object('activity_id',v_activity_id,'claimed_at',clock_timestamp(),'answer_index',p_answer_index),true);
  v_progression:=jsonb_set(v_progression,'{city_activity_claims}',v_claims,true);
  v_progression:=jsonb_set(v_progression,'{city_activity_marks}',to_jsonb(v_marks+1),true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'correct',true,'already_claimed',false,'city_id',p_city_id,'activity_id',v_activity_id,'marks',v_marks+1,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_claim_city_activity(uuid,text,integer) from public,anon;
grant execute on function public.adventure_world_claim_city_activity(uuid,text,integer) to authenticated;

with moved_sessions as (
  update public.adventure_world_sessions
  set world_state = jsonb_set(coalesce(world_state, '{}'::jsonb), '{city_id}', '"demone"'::jsonb, true),
      updated_at = clock_timestamp()
  where world_state->>'city_id' = 'lumequieto'
  returning id
)
update public.adventure_world_players
set position = jsonb_build_object('x', 0, 'y', 0, 'z', 3, 'yaw', 0),
    position_updated_at = clock_timestamp(),
    last_seen = clock_timestamp()
where session_id in (select id from moved_sessions);


-- Keep the generic city chest usable in every remaining city, including Arabnite and Amargenta.
create or replace function public.adventure_world_claim_city_treasure(
 p_session_id uuid,p_city_id text,p_treasure_id text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $
declare
 v_user uuid:=auth.uid();v_status text;v_world_state jsonb;v_progression jsonb;
 v_claimed jsonb;v_materials jsonb;v_quests jsonb;v_quest jsonb;
 v_material text;v_count_text text;v_count integer:=0;v_progress_text text;v_quest_progress integer:=0;
 v_revision_text text;v_revision integer:=0;v_next_state jsonb;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED';end if;
 if p_city_id is null or not(p_city_id=any(array['demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato','arabnite','amargenta']::text[])) then raise exception 'INVALID_TREASURE_CITY';end if;
 if p_treasure_id is distinct from p_city_id||'-city-chest' then raise exception 'INVALID_TREASURE_ID';end if;
 v_material:=case p_city_id
  when 'demone' then 'Braci' when 'robot' then 'Circuiti' when 'natura' then 'Germogli'
  when 'nuvola' then 'Filamenti' when 'umano' then 'Relitti' when 'luce' then 'Cristalli'
  when 'dolce' then 'Zuccheri' when 'marino' then 'Conchiglie' when 'orso' then 'Pelli'
  when 'mago' then 'Rune' when 'salato' then 'Sale'
  when 'arabnite' then 'Caramelle' when 'amargenta' then 'Chicchi' end;
 select status,world_state into v_status,v_world_state
 from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND';end if;
 if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE';end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_A_SESSION_MEMBER';end if;
 if coalesce(v_world_state->>'city_id','demone') is distinct from p_city_id then raise exception 'AVVENTURA_CITY_MISMATCH';end if;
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
 if v_count_text is null then v_count:=0;elsif v_count_text !~ '^[0-9]{1,6}
 then raise exception 'INVALID_RESIDENT_MATERIAL_COUNT';else v_count:=v_count_text::integer;end if;
 if v_count>999997 then raise exception 'RESIDENT_MATERIAL_CAP_REACHED';end if;
 v_materials:=jsonb_set(v_materials,array[v_material],to_jsonb(v_count+2),true);
 v_claimed:=jsonb_set(v_claimed,array[p_treasure_id],jsonb_build_object('claimed_at',clock_timestamp(),'material',v_material,'amount',2),true);
 v_quest:=v_quests->p_city_id;
 if jsonb_typeof(v_quest)='object' and v_quest->>'status'='accepted' and v_quest->>'material'=v_material then
  v_progress_text:=v_quest->>'progress';
  if v_progress_text is null or v_progress_text !~ '^[0-3]
 then raise exception 'INVALID_RESIDENT_QUEST_PROGRESS';end if;
  v_quest_progress:=least(3,v_progress_text::integer+2);
  v_quest:=jsonb_set(v_quest,'{progress}',to_jsonb(v_quest_progress),true);
  v_quests:=jsonb_set(v_quests,array[p_city_id],v_quest,true);
 end if;
 v_progression:=jsonb_set(v_progression,'{treasures}',v_claimed,true);
 v_progression:=jsonb_set(v_progression,'{materials}',v_materials,true);
 v_progression:=jsonb_set(v_progression,'{resident_quests}',v_quests,true);
 v_revision_text:=v_world_state->>'revision';
 if v_revision_text is not null and v_revision_text~'^[0-9]{1,9}
 then v_revision:=v_revision_text::integer;end if;
 v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
 v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
 update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
 return jsonb_build_object('ok',true,'city_id',p_city_id,'treasure_id',p_treasure_id,'material',v_material,'amount',2,'quest_progress',v_quest_progress,'progression',v_progression,'world_state',v_next_state);
end;
$;

revoke all on function public.adventure_world_claim_city_treasure(uuid,text,text) from public,anon;
grant execute on function public.adventure_world_claim_city_treasure(uuid,text,text) to authenticated;

notify pgrst, 'reload schema';

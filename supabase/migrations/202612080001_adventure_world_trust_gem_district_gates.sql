-- Shared 13-district Trust Gem progression for unified Avventura.
-- Braciombra is the starting district; each earned gem unlocks exactly the next district.
create or replace function public.adventure_world_record_trust_gem(
  p_session_id uuid, p_leader_id text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid(); v_status text; v_world_state jsonb; v_progression jsonb;
  v_defeated jsonb; v_revision integer:=0; v_next_state jsonb;
  v_order text[]:=array['demone','natura','nuvola','robot','umano','luce','dolce','marino','orso','mago','salato','arabnite','amargenta'];
  v_already boolean:=false;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_leader_id is null or not (p_leader_id=any(v_order)) then raise exception 'INVALID_TRUST_GEM'; end if;
  select status,world_state into v_status,v_world_state
  from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  -- A Trust Gem can only be earned by defeating the leader of the district
  -- currently active in the shared session; clients cannot claim future gems.
  if coalesce(v_world_state->>'city_id','') is distinct from p_leader_id then
    raise exception 'TRUST_GEM_DISTRICT_MISMATCH';
  end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_defeated:=coalesce(v_progression->'defeated_faction_leaders','[]'::jsonb);
  if jsonb_typeof(v_defeated) is distinct from 'array' then raise exception 'INVALID_TRUST_GEM_STATE'; end if;
  v_already:=v_defeated ? p_leader_id;
  if not v_already then v_defeated:=v_defeated||jsonb_build_array(p_leader_id); end if;
  v_progression:=jsonb_set(v_progression,'{defeated_faction_leaders}',v_defeated,true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'leader_id',p_leader_id,'already_recorded',v_already,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_record_trust_gem(uuid,text) from public,anon;
grant execute on function public.adventure_world_record_trust_gem(uuid,text) to authenticated;

create or replace function public.adventure_world_set_city(p_session_id uuid,p_city_id text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid(); v_host uuid; v_status text; v_current_state jsonb; v_next_state jsonb;
  v_progression jsonb; v_defeated jsonb; v_unlocked_count integer:=1; v_index integer; v_revision integer:=0;
  v_order text[]:=array['demone','natura','nuvola','robot','umano','luce','dolce','marino','orso','mago','salato','arabnite','amargenta'];
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_city_id is null or not (p_city_id=any(v_order)) then raise exception 'INVALID_AVVENTURA_DISTRICT'; end if;
  select host_id,status,world_state into v_host,v_status,v_current_state
  from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_host is distinct from v_user then raise exception 'ONLY_HOST_CAN_CHANGE_DISTRICT'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  v_progression:=coalesce(v_current_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_defeated:=coalesce(v_progression->'defeated_faction_leaders','[]'::jsonb);
  if jsonb_typeof(v_defeated) is distinct from 'array' then raise exception 'INVALID_TRUST_GEM_STATE'; end if;
  for v_index in 1..array_length(v_order,1)-1 loop
    if v_defeated ? v_order[v_index] then v_unlocked_count:=v_index+1; else exit; end if;
  end loop;
  if not (p_city_id=any(v_order[1:v_unlocked_count])) then raise exception 'DISTRICT_LOCKED_BY_TRUST_GEM'; end if;
  if coalesce(v_current_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_current_state->>'revision')::integer; end if;
  v_next_state:=coalesce(v_current_state,'{}'::jsonb)||jsonb_build_object(
    'city_id',p_city_id,'city_updated_at',clock_timestamp(),'revision',v_revision+1);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  update public.adventure_world_players
  set position=jsonb_build_object('x',0,'y',0,'z',3,'yaw',0),
      position_updated_at=clock_timestamp(),last_seen=clock_timestamp()
  where session_id=p_session_id;
  return v_next_state;
end;
$$;
revoke all on function public.adventure_world_set_city(uuid,text) from public,anon;
grant execute on function public.adventure_world_set_city(uuid,text) to authenticated;
notify pgrst,'reload schema';

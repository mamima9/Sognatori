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

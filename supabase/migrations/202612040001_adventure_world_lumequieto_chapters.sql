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

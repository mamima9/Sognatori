-- Host-controlled difficulty for the shared 1–5 player Avventura.
-- This changes only the session world_state and preserves all progression keys.
create or replace function public.adventure_world_set_difficulty(
  p_session_id uuid, p_difficulty text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  v_host uuid;
  v_status text;
  v_current_state jsonb;
  v_next_state jsonb;
  v_revision integer:=0;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_difficulty not in ('normale','infame') then raise exception 'INVALID_ADVENTURE_DIFFICULTY'; end if;
  select host_id,status,world_state into v_host,v_status,v_current_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_host is distinct from v_user then raise exception 'HOST_ONLY'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_current_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_current_state->>'revision')::integer; end if;
  v_next_state:=coalesce(v_current_state,'{}'::jsonb)||jsonb_build_object(
    'difficulty',p_difficulty,
    'difficulty_updated_at',clock_timestamp(),
    'revision',v_revision+1
  );
  update public.adventure_world_sessions
    set world_state=v_next_state,updated_at=clock_timestamp()
    where id=p_session_id;
  return v_next_state;
end;
$$;
revoke all on function public.adventure_world_set_difficulty(uuid,text) from public,anon;
grant execute on function public.adventure_world_set_difficulty(uuid,text) to authenticated;

notify pgrst, 'reload schema';

-- Free travel between all thirteen Avventura districts.
-- Keeps the host-only/session checks and the existing private access rule for Arabnite and Amargenta.
-- District travel no longer depends on Trust Gem or faction-trial progression.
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
  v_revision integer := 0;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_city_id is null or p_city_id <> all (array[
    'demone','natura','nuvola','robot','umano','luce',
    'dolce','marino','orso','mago','salato','arabnite','amargenta'
  ]::text[]) then
    raise exception 'INVALID_AVVENTURA_DISTRICT';
  end if;

  select host_id, status, world_state
    into v_host, v_status, v_current_state
  from public.adventure_world_sessions
  where id = p_session_id
  for update;

  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_host is distinct from v_user then raise exception 'ONLY_HOST_CAN_CHANGE_DISTRICT'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;

  -- Preserve the existing private access rule for the two special destinations.
  if p_city_id in ('arabnite', 'amargenta') then
    select lower(email) into v_user_email from auth.users where id = v_user;
    if v_user_email is distinct from 'bibitoeuro@gmail.com' then
      raise exception 'This city is privately sealed';
    end if;
  end if;

  if coalesce(v_current_state->>'revision', '') ~ '^[0-9]{1,9}$' then
    v_revision := (v_current_state->>'revision')::integer;
  end if;

  v_next_state := coalesce(v_current_state, '{}'::jsonb) || jsonb_build_object(
    'city_id', p_city_id,
    'city_updated_at', clock_timestamp(),
    'revision', v_revision + 1
  );

  update public.adventure_world_sessions
  set world_state = v_next_state,
      updated_at = clock_timestamp()
  where id = p_session_id;

  -- Move every member of the shared party to the same safe spawn.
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
notify pgrst, 'reload schema';

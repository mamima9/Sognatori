-- Shared city travel for the unified Avventura. Additive: no legacy progress or card data is touched.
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
    'lumequieto','demone','robot','natura','nuvola','umano','luce',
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

  -- Preserve the legacy private laboratory gate: Amargenta and its Arabnite bazaar remain Bibito-only.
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

  -- All party members arrive at the same safe spawn when the host changes city.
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

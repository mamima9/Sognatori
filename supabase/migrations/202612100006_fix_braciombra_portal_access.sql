-- Braciombra (canonical city ID: demone) and Arabnite are the two starting districts.
-- All subsequent districts require the Trust Gem from the immediately previous district.
-- Amargenta remains private and is still gated by Salmastra's Trust Gem.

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
  v_progression jsonb;
  v_defeated jsonb;
  v_revision integer := 0;
  v_portal_order text[] := array[
    'demone','robot','natura','nuvola','umano','luce',
    'dolce','marino','orso','mago','salato','amargenta'
  ];
  v_portal_index integer;
  v_required_gem_district text;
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

  -- Amargenta remains reserved for the personal tester account.
  if p_city_id = 'amargenta' then
    select lower(email) into v_user_email from auth.users where id = v_user;
    if v_user_email is distinct from 'bibitoeuro@gmail.com' then
      raise exception 'This city is privately sealed';
    end if;
  end if;

  -- Both starting districts are always open: Arabnite and Braciombra (demone).
  -- Every later portal requires the gem from the immediately preceding district.
  if p_city_id <> all(array['arabnite','demone']::text[]) then
    v_portal_index := array_position(v_portal_order, p_city_id);
    if v_portal_index is null then
      raise exception 'INVALID_AVVENTURA_DISTRICT';
    end if;

    v_required_gem_district := v_portal_order[v_portal_index - 1];
    v_progression := coalesce(v_current_state->'progression', '{}'::jsonb);
    if jsonb_typeof(v_progression) is distinct from 'object' then
      raise exception 'INVALID_PROGRESSION_STATE';
    end if;

    v_defeated := coalesce(v_progression->'defeated_faction_leaders', '[]'::jsonb);
    if jsonb_typeof(v_defeated) is distinct from 'array' then
      raise exception 'INVALID_TRUST_GEM_STATE';
    end if;

    if not (v_defeated ? v_required_gem_district) then
      raise exception 'DISTRICT_LOCKED_BY_TRUST_GEM';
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

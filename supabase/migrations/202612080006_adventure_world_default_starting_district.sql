-- Ensure every new Avventura session has a canonical starting district.
-- Legacy sessions missing city_id are initialized when the host starts the world.
-- Existing district/progression data is preserved.

create or replace function public.adventure_world_create_session(
  p_player_name text,
  p_character_id text,
  p_max_players integer,
  p_difficulty text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_session_id uuid;
  v_code text;
  v_name text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not public.adventure_world_valid_character(p_character_id) then raise exception 'Invalid Sognatore'; end if;
  if p_max_players is null or p_max_players not between 1 and 5 then
    raise exception 'Session size must be 1–5';
  end if;
  if p_difficulty is null or p_difficulty not in ('normale','infame') then
    raise exception 'INVALID_ADVENTURE_DIFFICULTY';
  end if;

  v_name := left(coalesce(nullif(trim(p_player_name), ''), 'Player'), 32);
  for i in 1..10 loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.adventure_world_sessions(room_code, host_id, max_players, status, world_state)
      values (
        v_code,
        v_user,
        p_max_players,
        case when p_max_players = 1 then 'playing' else 'waiting' end,
        jsonb_build_object(
          'schema_version', 1,
          'zone', 'piazza-lanterne',
          'revision', 0,
          'flags', '{}'::jsonb,
          'quests', '{}'::jsonb,
          'difficulty', p_difficulty,
          'city_id', 'demone'
        )
      )
      returning id into v_session_id;
      exit;
    exception when unique_violation then
      v_session_id := null;
    end;
  end loop;

  if v_session_id is null then raise exception 'Could not generate a session code'; end if;

  insert into public.adventure_world_players(session_id, user_id, player_name, character_id, ready)
  values (v_session_id, v_user, v_name, p_character_id, true);

  return v_session_id;
end
$$;

revoke all on function public.adventure_world_create_session(text,text,integer,text) from public, anon;
grant execute on function public.adventure_world_create_session(text,text,integer,text) to authenticated;

create or replace function public.adventure_world_start_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_session public.adventure_world_sessions;
  v_count integer;
  v_ready integer;
  v_world_state jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_session
  from public.adventure_world_sessions
  where id = p_session_id
  for update;
  if not found then raise exception 'Session not found'; end if;
  if v_session.host_id <> auth.uid() then raise exception 'Host only'; end if;
  if v_session.status <> 'waiting' then raise exception 'Session already started'; end if;

  update public.adventure_world_players
  set last_seen = now()
  where session_id = p_session_id and user_id = auth.uid();

  select count(*), count(*) filter (where ready)
  into v_count, v_ready
  from public.adventure_world_players
  where session_id = p_session_id
    and last_seen > now() - interval '90 seconds';

  if v_count < 1 or v_count > v_session.max_players or v_ready <> v_count then
    raise exception 'All connected players must be ready';
  end if;

  v_world_state := coalesce(v_session.world_state, '{}'::jsonb);
  if nullif(v_world_state->>'city_id', '') is null then
    v_world_state := v_world_state || jsonb_build_object('city_id', 'demone');
  end if;

  update public.adventure_world_sessions
  set status = 'playing',
      world_state = v_world_state,
      updated_at = now(),
      expires_at = now() + interval '24 hours'
  where id = p_session_id;
  return true;
end
$$;

revoke all on function public.adventure_world_start_session(uuid) from public, anon;
grant execute on function public.adventure_world_start_session(uuid) to authenticated;

notify pgrst, 'reload schema';

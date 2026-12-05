-- Adventure difficulty is chosen before the world starts and is immutable afterwards.
-- Persist it in world_state during creation so solo and multiplayer sessions share the same rule.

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
          'difficulty', p_difficulty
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

-- The old live-session difficulty switch is intentionally removed: the choice is now immutable.
drop function if exists public.adventure_world_set_difficulty(uuid,text);

notify pgrst, 'reload schema';

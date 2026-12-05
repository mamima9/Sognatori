-- Fix the no-traitor branch of Modalità Infame.
-- If the 50% draw assigns nobody, the adventurers must still receive a
-- terminal victory outcome after defeating all eleven faction leaders.
create or replace function public.adventure_world_record_leader_defeat(
  p_session_id uuid,
  p_leader_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_world_state jsonb;
  v_progression jsonb;
  v_defeated jsonb;
  v_outcome text;
  v_revision integer := 0;
  v_next_state jsonb;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_leader_id is null or not (p_leader_id = any(array[
    'demone','robot','natura','nuvola','umano','luce',
    'dolce','marino','orso','mago','salato'
  ]::text[])) then
    raise exception 'INVALID_FACTION_LEADER';
  end if;

  select world_state into v_world_state
  from public.adventure_world_sessions
  where id = p_session_id and status = 'playing'
  for update;
  if not found then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists (
    select 1 from public.adventure_world_players
    where session_id = p_session_id and user_id = v_user
  ) then raise exception 'NOT_A_SESSION_MEMBER'; end if;

  v_progression := v_world_state->'progression';
  if v_progression is null or v_progression = 'null'::jsonb then v_progression := '{}'::jsonb; end if;
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;

  v_defeated := v_progression->'defeated_faction_leaders';
  if v_defeated is null or v_defeated = 'null'::jsonb then v_defeated := '[]'::jsonb; end if;
  if jsonb_typeof(v_defeated) is distinct from 'array' then raise exception 'INVALID_FACTION_LEADER_PROGRESS'; end if;

  v_outcome := v_progression->>'infame_outcome';
  if v_outcome is not null then raise exception 'INFAME_CAMPAIGN_ALREADY_RESOLVED'; end if;

  if not (v_defeated @> jsonb_build_array(p_leader_id)) then
    v_defeated := v_defeated || jsonb_build_array(p_leader_id);
  end if;

  v_progression := jsonb_set(v_progression, '{defeated_faction_leaders}', v_defeated, true);

  -- The no-traitor result is still an Infame campaign: after all 11 leaders
  -- fall, persist the same public outcome so every client shows the end screen.
  if coalesce(v_world_state->>'difficulty', 'normale') = 'infame'
    and jsonb_array_length(v_defeated) >= 11 then
    v_progression := jsonb_set(v_progression, '{infame_outcome}', to_jsonb('adventurers_won'::text), true);
  end if;

  v_outcome := v_progression->>'infame_outcome';
  if coalesce(v_world_state->>'revision', '') ~ '^[0-9]{1,9}$' then
    v_revision := (v_world_state->>'revision')::integer;
  end if;
  v_next_state := jsonb_set(v_world_state, '{progression}', v_progression, true);
  v_next_state := jsonb_set(v_next_state, '{revision}', to_jsonb(v_revision + 1), true);

  update public.adventure_world_sessions
  set world_state = v_next_state, updated_at = clock_timestamp()
  where id = p_session_id;

  return jsonb_build_object(
    'ok', true,
    'defeated_faction_leaders', v_defeated,
    'defeated_count', jsonb_array_length(v_defeated),
    'campaign_won', jsonb_array_length(v_defeated) >= 11,
    'outcome', v_outcome
  );
end
$$;

revoke all on function public.adventure_world_record_leader_defeat(uuid, text) from public, anon;
grant execute on function public.adventure_world_record_leader_defeat(uuid, text) to authenticated;

notify pgrst, 'reload schema';

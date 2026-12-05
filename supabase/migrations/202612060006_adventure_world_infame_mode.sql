-- Modalità Infame and cooperative faction-campaign progression.
-- The secret role is never stored in the member-readable world_state JSON.
-- All role reads and role actions are scoped to auth.uid() through SECURITY DEFINER RPCs.

create table if not exists public.adventure_world_infame_roles (
  session_id uuid not null references public.adventure_world_sessions(id) on delete cascade,
  user_id uuid not null,
  sabotaged_city_ids text[] not null default '{}'::text[],
  created_at timestamptz not null default clock_timestamp(),
  primary key (session_id, user_id),
  foreign key (session_id, user_id)
    references public.adventure_world_players(session_id, user_id)
    on delete cascade
);

create unique index if not exists adventure_world_infame_one_traitor_per_session
  on public.adventure_world_infame_roles(session_id);

alter table public.adventure_world_infame_roles enable row level security;
revoke all on table public.adventure_world_infame_roles from public, anon, authenticated;

-- Host starts the room. In Infame mode, 3+ connected participants trigger
-- a server-side 50% roll; a successful roll secretly selects exactly one player.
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
  v_infame_user uuid;
  v_traitor_assigned boolean := false;
  v_world_state jsonb;
  v_progression jsonb;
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
  if coalesce(v_session.world_state->>'difficulty', 'normale') = 'infame' then
    if v_count < 3 then raise exception 'INFAME_REQUIRES_THREE_PLAYERS'; end if;

    v_traitor_assigned := random() < 0.5;
    if v_traitor_assigned then
      select user_id into v_infame_user
      from public.adventure_world_players
      where session_id = p_session_id
        and last_seen > now() - interval '90 seconds'
      order by random()
      limit 1;

      if v_infame_user is not null then
        insert into public.adventure_world_infame_roles(session_id, user_id)
        values (p_session_id, v_infame_user)
        on conflict (session_id, user_id) do nothing;
      end if;
    end if;

    v_progression := v_world_state->'progression';
    if v_progression is null or v_progression = 'null'::jsonb then v_progression := '{}'::jsonb; end if;
    if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
    v_progression := jsonb_set(v_progression, '{infame_traitor_assigned}', to_jsonb(v_traitor_assigned), true);
    v_world_state := jsonb_set(v_world_state, '{progression}', v_progression, true);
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

-- Returns only the authenticated player's own secret assignment.
create or replace function public.adventure_world_get_infame_role(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_role public.adventure_world_infame_roles;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if not exists (
    select 1 from public.adventure_world_sessions where id = p_session_id
  ) then raise exception 'SESSION_NOT_FOUND'; end if;
  if not exists (
    select 1 from public.adventure_world_players
    where session_id = p_session_id and user_id = v_user
  ) then raise exception 'NOT_A_SESSION_MEMBER'; end if;

  select * into v_role
  from public.adventure_world_infame_roles
  where session_id = p_session_id and user_id = v_user;

  if not found then
    return jsonb_build_object(
      'is_infame', false,
      'plan_progress', 0,
      'plan_required', 3,
      'completed', false
    );
  end if;

  return jsonb_build_object(
    'is_infame', true,
    'plan_progress', cardinality(v_role.sabotaged_city_ids),
    'plan_required', 3,
    'sabotaged_city_ids', to_jsonb(v_role.sabotaged_city_ids),
    'completed', cardinality(v_role.sabotaged_city_ids) >= 3
  );
end
$$;

-- Faction boss defeats are shared across the cooperative room.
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
  if jsonb_array_length(v_defeated) >= 11
    and v_progression->>'infame_traitor_assigned' = 'true' then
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

-- The Infame can sabotage an accepted resident quest once per city.
-- One quest point and one collected node are rolled back, so the party can recover.
create or replace function public.adventure_world_infame_sabotage(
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
  v_status text;
  v_world_state jsonb;
  v_progression jsonb;
  v_quests jsonb;
  v_nodes jsonb;
  v_quest jsonb;
  v_role public.adventure_world_infame_roles;
  v_defeated jsonb;
  v_outcome text;
  v_progress integer;
  v_revision integer := 0;
  v_next_state jsonb;
  v_node_id text;
  v_candidate text;
  v_sabotage_count integer := 0;
  v_plan_progress integer := 0;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_city_id is null or not (p_city_id = any(array[
    'lumequieto','demone','robot','natura','nuvola','umano','luce',
    'dolce','marino','orso','mago','salato','arabnite','amargenta'
  ]::text[])) then
    raise exception 'INVALID_INFAME_CITY';
  end if;

  select status, world_state into v_status, v_world_state
  from public.adventure_world_sessions
  where id = p_session_id
  for update;

  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists (
    select 1 from public.adventure_world_players
    where session_id = p_session_id and user_id = v_user
  ) then raise exception 'NOT_A_SESSION_MEMBER'; end if;

  select * into v_role
  from public.adventure_world_infame_roles
  where session_id = p_session_id and user_id = v_user
  for update;

  if not found then raise exception 'INFAME_ROLE_REQUIRED'; end if;
  if cardinality(v_role.sabotaged_city_ids) >= 3 then
    return jsonb_build_object('ok', true, 'completed', true, 'plan_progress', 3, 'plan_required', 3);
  end if;
  if p_city_id = any(v_role.sabotaged_city_ids) then
    raise exception 'INFAME_CITY_ALREADY_SABOTAGED';
  end if;

  if coalesce(v_world_state->>'city_id', 'lumequieto') is distinct from p_city_id then
    raise exception 'AVVENTURA_CITY_MISMATCH';
  end if;

  v_progression := v_world_state->'progression';
  if v_progression is null or v_progression = 'null'::jsonb then v_progression := '{}'::jsonb; end if;
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;

  v_outcome := v_progression->>'infame_outcome';
  if v_outcome is not null then raise exception 'INFAME_CAMPAIGN_ALREADY_RESOLVED'; end if;

  v_defeated := v_progression->'defeated_faction_leaders';
  if jsonb_typeof(v_defeated) = 'array' and jsonb_array_length(v_defeated) >= 11 then
    raise exception 'INFAME_CAMPAIGN_ALREADY_WON';
  end if;

  v_quests := v_progression->'resident_quests';
  if v_quests is null or v_quests = 'null'::jsonb then v_quests := '{}'::jsonb; end if;
  v_nodes := v_progression->'collected_nodes';
  if v_nodes is null or v_nodes = 'null'::jsonb then v_nodes := '{}'::jsonb; end if;
  if jsonb_typeof(v_quests) is distinct from 'object' then raise exception 'INVALID_RESIDENT_QUEST_STATE'; end if;
  if jsonb_typeof(v_nodes) is distinct from 'object' then raise exception 'INVALID_COLLECTED_RESOURCE_NODES'; end if;

  v_quest := v_quests->p_city_id;
  if jsonb_typeof(v_quest) is distinct from 'object'
    or v_quest->>'status' is distinct from 'accepted' then
    raise exception 'INFAME_NO_ACTIVE_QUEST';
  end if;
  if coalesce(v_quest->>'progress', '') !~ '^[0-3]$' then raise exception 'INVALID_RESIDENT_QUEST_PROGRESS'; end if;

  v_progress := (v_quest->>'progress')::integer;
  if v_progress < 1 then raise exception 'INFAME_QUEST_NOT_SABOTAGEABLE'; end if;

  foreach v_candidate in array array[
    p_city_id || '-resource-03', p_city_id || '-resource-02', p_city_id || '-resource-01'
  ]::text[] loop
    if v_nodes ? v_candidate then
      v_node_id := v_candidate;
      exit;
    end if;
  end loop;
  if v_node_id is null then raise exception 'INFAME_NO_RESOURCE_TO_SABOTAGE'; end if;
  v_nodes := v_nodes - v_node_id;

  if coalesce(v_quest->>'sabotage_count', '') ~ '^[0-9]{1,6}$' then
    v_sabotage_count := (v_quest->>'sabotage_count')::integer;
  end if;
  v_quest := jsonb_set(v_quest, '{progress}', to_jsonb(v_progress - 1), true);
  v_quest := v_quest || jsonb_build_object(
    'last_sabotaged_at', clock_timestamp(),
    'sabotage_count', v_sabotage_count + 1
  );
  v_quests := jsonb_set(v_quests, array[p_city_id], v_quest, true);
  v_progression := jsonb_set(v_progression, '{resident_quests}', v_quests, true);
  v_progression := jsonb_set(v_progression, '{collected_nodes}', v_nodes, true);

  v_plan_progress := cardinality(v_role.sabotaged_city_ids) + 1;
  if v_plan_progress >= 3 then
    v_progression := jsonb_set(v_progression, '{infame_outcome}', to_jsonb('infame_won'::text), true);
  end if;

  if coalesce(v_world_state->>'revision', '') ~ '^[0-9]{1,9}$' then
    v_revision := (v_world_state->>'revision')::integer;
  end if;
  v_next_state := jsonb_set(v_world_state, '{progression}', v_progression, true);
  v_next_state := jsonb_set(v_next_state, '{revision}', to_jsonb(v_revision + 1), true);

  update public.adventure_world_sessions
  set world_state = v_next_state, updated_at = clock_timestamp()
  where id = p_session_id;

  update public.adventure_world_infame_roles
  set sabotaged_city_ids = array_append(sabotaged_city_ids, p_city_id)
  where session_id = p_session_id and user_id = v_user;

  return jsonb_build_object(
    'ok', true,
    'city_id', p_city_id,
    'respawned_node_id', v_node_id,
    'quest_progress', v_progress - 1,
    'plan_progress', v_plan_progress,
    'plan_required', 3,
    'completed', v_plan_progress >= 3,
    'outcome', case when v_plan_progress >= 3 then 'infame_won' else null end
  );
end
$$;

revoke all on function public.adventure_world_start_session(uuid) from public, anon;
revoke all on function public.adventure_world_get_infame_role(uuid) from public, anon;
revoke all on function public.adventure_world_record_leader_defeat(uuid, text) from public, anon;
revoke all on function public.adventure_world_infame_sabotage(uuid, text) from public, anon;

grant execute on function public.adventure_world_start_session(uuid) to authenticated;
grant execute on function public.adventure_world_get_infame_role(uuid) to authenticated;
grant execute on function public.adventure_world_record_leader_defeat(uuid, text) to authenticated;
grant execute on function public.adventure_world_infame_sabotage(uuid, text) to authenticated;

notify pgrst, 'reload schema';

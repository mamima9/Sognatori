-- Shared server-authoritative co-op battle engine for Trust Gem dungeon trials.
-- Additive migration. Keeps the existing lobby and team-selection RPCs intact.

create or replace function public.adventure_trust_trial_start_battle_internal(
  p_room_id uuid,
  p_battle_state jsonb,
  p_owner_map jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_room public.adventure_trust_trial_rooms;
begin
  if coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' then
    raise exception 'SERVICE_ROLE_REQUIRED';
  end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status='battle' then
    return jsonb_build_object('ok',true,'already_started',true,'battle_state',v_room.battle_state);
  end if;
  if v_room.status<>'battle_ready' then raise exception 'TRUST_TRIAL_NOT_READY'; end if;
  if jsonb_typeof(p_battle_state)<>'object'
    or jsonb_typeof(p_battle_state->'player_team')<>'array'
    or jsonb_array_length(p_battle_state->'player_team')<>4
    or jsonb_typeof(p_battle_state->'enemy_team')<>'array'
    or jsonb_array_length(p_battle_state->'enemy_team')<>4
    or jsonb_typeof(p_owner_map)<>'object' then
    raise exception 'INVALID_TRUST_TRIAL_BATTLE_STATE';
  end if;
  update public.adventure_trust_trial_rooms
  set status='battle',battle_state=p_battle_state || jsonb_build_object('revision',1,'turn',1,'actions','{}'::jsonb),
      turn_number=1,updated_at=clock_timestamp()
  where id=p_room_id;
  return jsonb_build_object('ok',true,'already_started',false);
end;
$$;

create or replace function public.adventure_trust_trial_submit_action(
  p_room_id uuid,
  p_actor_id text,
  p_action jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  v_room public.adventure_trust_trial_rooms;
  v_state jsonb;
  v_actor jsonb;
  v_owner uuid;
  v_action_type text;
  v_target_id text;
  v_active_ids text[];
  v_required integer:=0;
  v_submitted integer:=0;
  v_player jsonb;
  v_target jsonb;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status<>'battle' then raise exception 'TRUST_TRIAL_NOT_ACCEPTING_ACTIONS'; end if;
  if not exists(select 1 from public.adventure_trust_trial_players where room_id=p_room_id and user_id=v_user) then
    raise exception 'NOT_A_TRUST_TRIAL_MEMBER';
  end if;
  if p_actor_id is null or p_actor_id !~ '^[a-z0-9-]{2,80}$' or jsonb_typeof(p_action)<>'object' then
    raise exception 'INVALID_TRUST_TRIAL_ACTION';
  end if;
  v_state:=v_room.battle_state;
  select value into v_actor from jsonb_array_elements(v_state->'player_team') where value->>'id'=p_actor_id;
  if v_actor is null or coalesce((v_actor->>'fainted')::boolean,false) or coalesce((v_actor->>'hp')::integer,0)<=0 then
    raise exception 'ACTOR_NOT_AVAILABLE';
  end if;
  select user_id into v_owner from public.adventure_trust_trial_players
  where room_id=p_room_id and p_actor_id=any(selected_sognatori);
  if v_owner is null or v_owner<>v_user then raise exception 'NOT_YOUR_SOGNATORE'; end if;
  if not exists(
    select 1 from jsonb_array_elements_text(v_state->'active_player_ids') a where a=p_actor_id
  ) then raise exception 'ACTOR_NOT_ACTIVE'; end if;

  v_action_type:=p_action->>'type';
  if v_action_type is null or v_action_type not in ('attack','protect') then raise exception 'INVALID_TRUST_TRIAL_ACTION_TYPE'; end if;
  if v_action_type='attack' then
    v_target_id:=p_action->>'targetId';
    if not exists(select 1 from jsonb_array_elements(v_state->'enemy_team') e
      where e->>'id'=v_target_id and not coalesce((e->>'fainted')::boolean,false) and coalesce((e->>'hp')::integer,0)>0) then
      raise exception 'INVALID_TRUST_TRIAL_TARGET';
    end if;
  elsif v_action_type='switch' then
    v_target_id:=p_action->>'targetId';
    select value into v_target from jsonb_array_elements(v_state->'player_team') where value->>'id'=v_target_id;
    if v_target is null or coalesce((v_target->>'fainted')::boolean,false) or coalesce((v_target->>'hp')::integer,0)<=0 then
      raise exception 'INVALID_TRUST_TRIAL_SWITCH_TARGET';
    end if;
    if not exists(select 1 from public.adventure_trust_trial_players
      where room_id=p_room_id and user_id=v_user and v_target_id=any(selected_sognatori)) then
      raise exception 'CANNOT_SWITCH_TO_TEAMMATE_SOGNATORE';
    end if;
    if exists(select 1 from jsonb_array_elements_text(v_state->'active_player_ids') a where a=v_target_id) then
      raise exception 'SWITCH_TARGET_ALREADY_ACTIVE';
    end if;
  end if;

  v_state:=jsonb_set(v_state,array['actions',p_actor_id],p_action,true);
  select array_agg(value->>'id') into v_active_ids
    from jsonb_array_elements(v_state->'player_team') value
    where value->>'id'=any(array(select jsonb_array_elements_text(v_state->'active_player_ids')))
      and not coalesce((value->>'fainted')::boolean,false)
      and coalesce((value->>'hp')::integer,0)>0;
  v_required:=coalesce(cardinality(v_active_ids),0);
  select count(*) into v_submitted from unnest(coalesce(v_active_ids,'{}'::text[])) id
    where v_state->'actions' ? id;
  update public.adventure_trust_trial_rooms set battle_state=v_state,updated_at=clock_timestamp() where id=p_room_id;
  return jsonb_build_object('ok',true,'ready',v_required>0 and v_submitted=v_required,
    'submitted',v_submitted,'required',v_required,'revision',coalesce((v_state->>'revision')::integer,1));
end;
$$;

create or replace function public.adventure_trust_trial_claim_resolution_internal(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare v_room public.adventure_trust_trial_rooms; v_state jsonb; v_needed integer; v_have integer;
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status<>'battle' then raise exception 'TRUST_TRIAL_NOT_RESOLVABLE'; end if;
  v_state:=v_room.battle_state;
  select count(*) into v_needed from jsonb_array_elements(v_state->'player_team') p
    where p->>'id'=any(array(select jsonb_array_elements_text(v_state->'active_player_ids')))
      and not coalesce((p->>'fainted')::boolean,false) and coalesce((p->>'hp')::integer,0)>0;
  select count(*) into v_have from jsonb_object_keys(coalesce(v_state->'actions','{}'::jsonb));
  if v_needed=0 or v_have<v_needed then raise exception 'TRUST_TRIAL_ACTIONS_INCOMPLETE'; end if;
  update public.adventure_trust_trial_rooms set status='resolving',updated_at=clock_timestamp() where id=p_room_id;
  return jsonb_build_object('ok',true,'battle_state',v_state,'revision',coalesce((v_state->>'revision')::integer,1));
end;
$$;

create or replace function public.adventure_trust_trial_commit_resolution_internal(
  p_room_id uuid,p_expected_revision integer,p_battle_state jsonb,p_result text
) returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare v_room public.adventure_trust_trial_rooms; v_status text;
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
  if p_result not in ('continue','won','lost') then raise exception 'INVALID_TRUST_TRIAL_RESULT'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status<>'resolving' then raise exception 'TRUST_TRIAL_NOT_RESOLVING'; end if;
  if coalesce((v_room.battle_state->>'revision')::integer,0)<>p_expected_revision then raise exception 'TRUST_TRIAL_REVISION_CONFLICT'; end if;
  v_status:=case p_result when 'won' then 'won' when 'lost' then 'lost' else 'battle' end;
  update public.adventure_trust_trial_rooms
  set status=v_status,battle_state=p_battle_state || jsonb_build_object('revision',p_expected_revision+1),
      turn_number=coalesce((p_battle_state->>'turn')::integer,turn_number),updated_at=clock_timestamp()
  where id=p_room_id;
  return jsonb_build_object('ok',true,'status',v_status,'revision',p_expected_revision+1);
end;
$$;

create or replace function public.adventure_trust_trial_claim_reward(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare v_user uuid:=auth.uid(); v_room public.adventure_trust_trial_rooms; v_result jsonb; v_world jsonb; v_progression jsonb; v_defeated jsonb; v_revision integer:=0;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if not exists(select 1 from public.adventure_trust_trial_players where room_id=p_room_id and user_id=v_user) then
    raise exception 'NOT_A_TRUST_TRIAL_MEMBER';
  end if;
  if v_room.status<>'won' then raise exception 'TRUST_TRIAL_NOT_WON'; end if;
  if v_room.reward_claimed then return jsonb_build_object('ok',true,'already_claimed',true); end if;
  v_result:=public.adventure_world_complete_city_dungeon_boss(v_room.session_id,v_room.district_id,v_room.boss_id);
  -- The matching Trust Gem is the portal-unlock flag used by adventure_world_set_city.
  select world_state into v_world from public.adventure_world_sessions where id=v_room.session_id for update;
  v_progression:=coalesce(v_world->'progression','{}'::jsonb);
  v_defeated:=coalesce(v_progression->'defeated_faction_leaders','[]'::jsonb);
  if jsonb_typeof(v_defeated) is distinct from 'array' then raise exception 'INVALID_TRUST_GEM_STATE'; end if;
  if not (v_defeated ? v_room.district_id) then
    v_defeated:=v_defeated || jsonb_build_array(v_room.district_id);
    v_progression:=jsonb_set(v_progression,'{defeated_faction_leaders}',v_defeated,true);
    if coalesce(v_world->>'revision','')~'^[0-9]{1,9}
  return v_result || jsonb_build_object('already_claimed',false);
end;
$$;

revoke all on function public.adventure_trust_trial_start_battle_internal(uuid,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.adventure_trust_trial_claim_resolution_internal(uuid) from public,anon,authenticated;
revoke all on function public.adventure_trust_trial_commit_resolution_internal(uuid,integer,jsonb,text) from public,anon,authenticated;
grant execute on function public.adventure_trust_trial_start_battle_internal(uuid,jsonb,jsonb) to service_role;
grant execute on function public.adventure_trust_trial_claim_resolution_internal(uuid) to service_role;
grant execute on function public.adventure_trust_trial_commit_resolution_internal(uuid,integer,jsonb,text) to service_role;
revoke all on function public.adventure_trust_trial_submit_action(uuid,text,jsonb) from public,anon;
grant execute on function public.adventure_trust_trial_submit_action(uuid,text,jsonb) to authenticated;
revoke all on function public.adventure_trust_trial_claim_reward(uuid) from public,anon;
grant execute on function public.adventure_trust_trial_claim_reward(uuid) to authenticated;

notify pgrst,'reload schema';

create or replace function public.adventure_trust_trial_release_resolution_internal(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
  update public.adventure_trust_trial_rooms set status='battle',updated_at=clock_timestamp()
  where id=p_room_id and status='resolving';
  return found;
end;
$$;
revoke all on function public.adventure_trust_trial_release_resolution_internal(uuid) from public,anon,authenticated;
grant execute on function public.adventure_trust_trial_release_resolution_internal(uuid) to service_role;
notify pgrst,'reload schema';
 then v_revision:=(v_world->>'revision')::integer; end if;
    v_world:=jsonb_set(v_world,'{progression}',v_progression,true);
    v_world:=jsonb_set(v_world,'{revision}',to_jsonb(v_revision+1),true);
    update public.adventure_world_sessions set world_state=v_world,updated_at=clock_timestamp() where id=v_room.session_id;
  end if;
  update public.adventure_trust_trial_rooms set reward_claimed=true,updated_at=clock_timestamp() where id=p_room_id;
  return v_result || jsonb_build_object('already_claimed',false);
end;
$$;

revoke all on function public.adventure_trust_trial_start_battle_internal(uuid,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.adventure_trust_trial_claim_resolution_internal(uuid) from public,anon,authenticated;
revoke all on function public.adventure_trust_trial_commit_resolution_internal(uuid,integer,jsonb,text) from public,anon,authenticated;
grant execute on function public.adventure_trust_trial_start_battle_internal(uuid,jsonb,jsonb) to service_role;
grant execute on function public.adventure_trust_trial_claim_resolution_internal(uuid) to service_role;
grant execute on function public.adventure_trust_trial_commit_resolution_internal(uuid,integer,jsonb,text) to service_role;
revoke all on function public.adventure_trust_trial_submit_action(uuid,text,jsonb) from public,anon;
grant execute on function public.adventure_trust_trial_submit_action(uuid,text,jsonb) to authenticated;
revoke all on function public.adventure_trust_trial_claim_reward(uuid) from public,anon;
grant execute on function public.adventure_trust_trial_claim_reward(uuid) to authenticated;

notify pgrst,'reload schema';

create or replace function public.adventure_trust_trial_release_resolution_internal(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp
as $$
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
  update public.adventure_trust_trial_rooms set status='battle',updated_at=clock_timestamp()
  where id=p_room_id and status='resolving';
  return found;
end;
$$;
revoke all on function public.adventure_trust_trial_release_resolution_internal(uuid) from public,anon,authenticated;
grant execute on function public.adventure_trust_trial_release_resolution_internal(uuid) to service_role;
notify pgrst,'reload schema';

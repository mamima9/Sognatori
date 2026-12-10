-- Trust Trial becomes a strict two-player 2v2 encounter.
-- Each player confirms by interacting with the same dungeon boss, then chooses one titular Sognatore.
alter table public.adventure_trust_trial_players
  add column if not exists interacted_at timestamptz;

alter table public.adventure_trust_trial_rooms
  drop constraint if exists adventure_trust_trial_rooms_status_check;
alter table public.adventure_trust_trial_rooms
  add constraint adventure_trust_trial_rooms_status_check
  check (status = any(array[
    'waiting_for_players','team_selection','voting','battle_ready','battle','resolving',
    'won','lost','cancelled'
  ]::text[]));

drop index if exists public.adventure_trust_trial_one_open_per_district;
-- Discard any legacy 1-to-5-player lobby so it cannot block a fresh 2-player trial.
update public.adventure_trust_trial_rooms
set status='cancelled', updated_at=now()
where status in ('waiting_for_players','team_selection','voting','battle_ready','battle','resolving');
create unique index adventure_trust_trial_one_open_per_district
  on public.adventure_trust_trial_rooms(session_id, district_id)
  where status in ('waiting_for_players','team_selection','voting','battle_ready','battle','resolving');

create or replace function public.adventure_trust_trial_open(
  p_session_id uuid, p_district_id text, p_boss_id text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_world jsonb;
  v_status text;
  v_room public.adventure_trust_trial_rooms;
  v_expected_boss text;
  v_existing uuid;
  v_member_count integer;
  v_interacted_count integer;
  v_active uuid[];
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  v_expected_boss := case p_district_id
    when 'demone' then 'braciombra-warden'
    when 'robot' then 'ferrovia-warden'
    when 'natura' then 'verdelume-warden'
    when 'nuvola' then 'altacielo-warden'
    when 'umano' then 'crocevia-warden'
    when 'luce' then 'auroria-warden'
    when 'dolce' then 'zuccheria-warden'
    when 'marino' then 'marequieto-warden'
    when 'orso' then 'zannaforte-warden'
    when 'mago' then 'arcania-warden'
    when 'salato' then 'salmastra-warden'
    when 'amargenta' then 'amargenta-warden'
    else null end;
  if v_expected_boss is null or p_boss_id is distinct from v_expected_boss then
    raise exception 'INVALID_TRUST_TRIAL_DISTRICT';
  end if;

  select status, world_state into v_status, v_world
  from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world->>'city_id','') is distinct from p_district_id then
    raise exception 'AVVENTURA_DISTRICT_MISMATCH';
  end if;

  select id into v_existing from public.adventure_trust_trial_rooms
  where session_id=p_session_id and district_id=p_district_id
    and status in ('waiting_for_players','team_selection','battle_ready','battle','resolving')
  order by created_at desc limit 1 for update;

  if v_existing is not null then
    select count(*) into v_member_count from public.adventure_trust_trial_players
      where room_id=v_existing;
    if not exists(select 1 from public.adventure_trust_trial_players where room_id=v_existing and user_id=v_user) then
      if (select status from public.adventure_trust_trial_rooms where id=v_existing) <> 'waiting_for_players'
        or v_member_count >= 2 then
        raise exception 'TRUST_TRIAL_ALREADY_IN_PROGRESS';
      end if;
      insert into public.adventure_trust_trial_players(room_id,user_id,interacted_at)
      values(v_existing,v_user,now());
      update public.adventure_trust_trial_rooms
      set active_player_ids=array_append(active_player_ids,v_user), updated_at=now()
      where id=v_existing;
    else
      update public.adventure_trust_trial_players
      set interacted_at=coalesce(interacted_at,now()), updated_at=now()
      where room_id=v_existing and user_id=v_user;
    end if;

    select count(*) into v_interacted_count from public.adventure_trust_trial_players
      where room_id=v_existing and interacted_at is not null;
    if v_interacted_count=2 then
      update public.adventure_trust_trial_rooms
      set status='team_selection', updated_at=now()
      where id=v_existing and status='waiting_for_players';
    end if;
    select * into v_room from public.adventure_trust_trial_rooms where id=v_existing;
    return jsonb_build_object('ok',true,'room_id',v_existing,'resumed',true,
      'status',v_room.status,'player_count',v_member_count,'interacted_count',v_interacted_count);
  end if;

  insert into public.adventure_trust_trial_rooms(
    session_id,district_id,boss_id,status,active_player_ids,created_by
  ) values (p_session_id,p_district_id,p_boss_id,'waiting_for_players',array[v_user],v_user)
  returning * into v_room;
  insert into public.adventure_trust_trial_players(room_id,user_id,interacted_at)
  values(v_room.id,v_user,now());

  return jsonb_build_object('ok',true,'room_id',v_room.id,'resumed',false,
    'status','waiting_for_players','player_count',1,'interacted_count',1);
end;
$$;

create or replace function public.adventure_trust_trial_submit_team(
  p_room_id uuid, p_sognatore_ids text[]
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_room public.adventure_trust_trial_rooms;
  v_submitted integer;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status <> 'team_selection' then raise exception 'TRUST_TRIAL_NOT_SELECTING_TEAM'; end if;
  if cardinality(coalesce(v_room.active_player_ids,'{}'::uuid[])) <> 2 then
    raise exception 'TRUST_TRIAL_REQUIRES_TWO_PLAYERS';
  end if;
  if not (v_user = any(v_room.active_player_ids)) then raise exception 'PLAYER_NOT_SELECTED_FOR_THIS_TRIAL'; end if;
  if p_sognatore_ids is null or cardinality(p_sognatore_ids) <> 1 then
    raise exception 'TRUST_TRIAL_REQUIRES_ONE_SOGNATORE_PER_PLAYER';
  end if;
  if p_sognatore_ids[1] !~ '^[a-z0-9-]{2,40}$' then raise exception 'INVALID_SOGNATORE_ID'; end if;

  update public.adventure_trust_trial_players
  set selected_sognatori=p_sognatore_ids,updated_at=now()
  where room_id=p_room_id and user_id=v_user;

  select count(*) into v_submitted from public.adventure_trust_trial_players
  where room_id=p_room_id and user_id=any(v_room.active_player_ids)
    and cardinality(selected_sognatori)=1;
  if v_submitted < 2 then
    return jsonb_build_object('ok',true,'ready',false,'submitted_players',v_submitted,'required_players',2);
  end if;

  update public.adventure_trust_trial_rooms set status='battle_ready',updated_at=now()
  where id=p_room_id;
  return jsonb_build_object('ok',true,'ready',true,'team_size',2);
end;
$$;

revoke all on function public.adventure_trust_trial_open(uuid,text,text) from public,anon;
revoke all on function public.adventure_trust_trial_submit_team(uuid,text[]) from public,anon;
grant execute on function public.adventure_trust_trial_open(uuid,text,text) to authenticated;
grant execute on function public.adventure_trust_trial_submit_team(uuid,text[]) to authenticated;
notify pgrst,'reload schema';


-- The shared battle state now contains exactly the two player-owned Sognatori
-- and two dungeon custodians, all active from the opening turn.
create or replace function public.adventure_trust_trial_start_battle_internal(
  p_room_id uuid, p_battle_state jsonb, p_owner_map jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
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
  if jsonb_typeof(p_battle_state) is distinct from 'object'
    or jsonb_typeof(p_battle_state->'player_team') is distinct from 'array'
    or jsonb_typeof(p_battle_state->'enemy_team') is distinct from 'array'
    or jsonb_typeof(p_owner_map) is distinct from 'object' then
    raise exception 'INVALID_TRUST_TRIAL_BATTLE_STATE';
  end if;
  if jsonb_array_length(p_battle_state->'player_team')<>2
    or jsonb_array_length(p_battle_state->'enemy_team')<>2 then
    raise exception 'TRUST_TRIAL_REQUIRES_TWO_VERSUS_TWO';
  end if;
  update public.adventure_trust_trial_rooms
  set status='battle',
      battle_state=p_battle_state || jsonb_build_object('revision',1,'turn',1,'actions','{}'::jsonb),
      turn_number=1,updated_at=clock_timestamp()
  where id=p_room_id;
  return jsonb_build_object('ok',true,'already_started',false);
end;
$$;

revoke all on function public.adventure_trust_trial_start_battle_internal(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.adventure_trust_trial_start_battle_internal(uuid,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';

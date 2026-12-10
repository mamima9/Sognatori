-- Restore the 1-5 player Trust Trial party rules and four-versus-four battle.
alter table public.adventure_trust_trial_players add column if not exists interacted_at timestamptz;
alter table public.adventure_trust_trial_rooms add column if not exists vote_round integer not null default 0;
alter table public.adventure_trust_trial_rooms add column if not exists last_vote_tie boolean not null default false;

alter table public.adventure_trust_trial_rooms drop constraint if exists adventure_trust_trial_rooms_status_check;
alter table public.adventure_trust_trial_rooms add constraint adventure_trust_trial_rooms_status_check
check (status = any(array['waiting_for_players','team_selection','voting','battle_ready','battle','resolving','won','lost','cancelled']::text[]));

drop index if exists public.adventure_trust_trial_one_open_per_district;
create unique index adventure_trust_trial_one_open_per_district
on public.adventure_trust_trial_rooms(session_id,district_id)
where status in ('waiting_for_players','team_selection','voting','battle_ready','battle','resolving');

create or replace function public.adventure_trust_trial_open(
  p_session_id uuid,
  p_district_id text,
  p_boss_id text
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_world jsonb;
  v_status text;
  v_room public.adventure_trust_trial_rooms;
  v_expected_boss text;
  v_members uuid[];
  v_interacted integer;
  v_member_count integer;
  v_existing uuid;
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
  from public.adventure_world_sessions
  where id = p_session_id
  for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists (
    select 1 from public.adventure_world_players
    where session_id = p_session_id and user_id = v_user
  ) then raise exception 'NOT_A_SESSION_MEMBER'; end if;
  if coalesce(v_world->>'city_id','') is distinct from p_district_id then
    raise exception 'AVVENTURA_DISTRICT_MISMATCH';
  end if;

  select id into v_existing
  from public.adventure_trust_trial_rooms
  where session_id = p_session_id and district_id = p_district_id
    and status in ('waiting_for_players','team_selection','voting','battle_ready','battle','resolving')
  order by created_at desc limit 1 for update;
  if v_existing is not null then
    if not exists(select 1 from public.adventure_trust_trial_players where room_id=v_existing and user_id=v_user) then
      raise exception 'TRUST_TRIAL_ALREADY_IN_PROGRESS';
    end if;
    update public.adventure_trust_trial_players
      set interacted_at=coalesce(interacted_at,now()),updated_at=now()
      where room_id=v_existing and user_id=v_user;
    select count(*) into v_interacted from public.adventure_trust_trial_players
      where room_id=v_existing and interacted_at is not null;
    select count(*) into v_member_count from public.adventure_trust_trial_players where room_id=v_existing;
    if v_interacted=v_member_count then
      update public.adventure_trust_trial_rooms
      set status=case when v_member_count = 5 then 'voting' else 'team_selection' end,
          active_player_ids=case when v_member_count=5 then '{}'::uuid[] else
            (select array_agg(user_id order by joined_at,user_id) from public.adventure_trust_trial_players where room_id=v_existing) end,
          updated_at=now()
      where id=v_existing and status='waiting_for_players';
    end if;
    return jsonb_build_object('ok',true,'room_id',v_existing,'resumed',true,
      'status',(select status from public.adventure_trust_trial_rooms where id=v_existing),
      'interacted_players',v_interacted,'required_players',v_member_count);
  end if;

  select array_agg(user_id order by joined_at, user_id)
    into v_members
  from public.adventure_world_players
  where session_id = p_session_id
    and last_seen > now() - interval '90 seconds';

  v_member_count := coalesce(array_length(v_members,1),0);
  if v_member_count < 1 or v_member_count > 5 then
    raise exception 'TRUST_TRIAL_REQUIRES_1_TO_5_ONLINE_PLAYERS';
  end if;
  if not (v_user = any(v_members)) then raise exception 'NOT_ONLINE_IN_ADVENTURE'; end if;

  insert into public.adventure_trust_trial_rooms(
    session_id,district_id,boss_id,status,active_player_ids,created_by
  ) values (
    p_session_id,p_district_id,p_boss_id,
     'waiting_for_players',
    '{}'::uuid[],
    v_user
  ) returning * into v_room;

  insert into public.adventure_trust_trial_players(room_id,user_id,interacted_at)
  select v_room.id, member_id, case when member_id=v_user then now() else null end
  from unnest(v_members) as member_id;

  return jsonb_build_object(
    'ok',true,'room_id',v_room.id,'resumed',false,
    'status',v_room.status,'player_count',v_member_count,'interacted_players',1,
    'players',to_jsonb(v_members)
  );
end;
$$;

create or replace function public.adventure_trust_trial_vote(
  p_room_id uuid, p_exclude_user_id uuid
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_room public.adventure_trust_trial_rooms;
  v_count integer;
  v_votes integer;
  v_top_count integer;
  v_top_candidates integer;
  v_excluded uuid;
  v_active uuid[];
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status <> 'voting' then raise exception 'TRUST_TRIAL_NOT_IN_VOTING'; end if;
  if not exists(select 1 from public.adventure_trust_trial_players where room_id=p_room_id and user_id=v_user) then
    raise exception 'NOT_A_TRUST_TRIAL_MEMBER';
  end if;
  if p_exclude_user_id is null or not exists(
    select 1 from public.adventure_trust_trial_players where room_id=p_room_id and user_id=p_exclude_user_id
  ) then raise exception 'INVALID_TRUST_TRIAL_VOTE'; end if;

  update public.adventure_trust_trial_players set vote_exclude_user_id=p_exclude_user_id,updated_at=now()
  where room_id=p_room_id and user_id=v_user;

  select count(*) into v_count from public.adventure_trust_trial_players where room_id=p_room_id;
  select count(*) into v_votes from public.adventure_trust_trial_players
    where room_id=p_room_id and vote_exclude_user_id is not null;
  if v_votes < v_count then
    return jsonb_build_object('ok',true,'resolved',false,'votes',v_votes,'required',v_count,'tie',false);
  end if;

  select max(c) into v_top_count from (
    select count(*) c from public.adventure_trust_trial_players
    where room_id=p_room_id group by vote_exclude_user_id
  ) totals;
  select count(*) into v_top_candidates from (
    select count(*) c from public.adventure_trust_trial_players
    where room_id=p_room_id group by vote_exclude_user_id
  ) totals where c=v_top_count;

  if v_top_candidates>1 then
    update public.adventure_trust_trial_players
      set vote_exclude_user_id=null,updated_at=now() where room_id=p_room_id;
    update public.adventure_trust_trial_rooms
      set vote_round=coalesce(vote_round,0)+1,last_vote_tie=true,updated_at=now()
      where id=p_room_id;
    return jsonb_build_object('ok',true,'resolved',false,'tie',true,'votes',0,'required',v_count,
      'message','Parità nella votazione: si ripete il voto.');
  end if;

  select vote_exclude_user_id into v_excluded
  from public.adventure_trust_trial_players where room_id=p_room_id
  group by vote_exclude_user_id order by count(*) desc limit 1;

  select array_agg(user_id order by joined_at,user_id) into v_active
  from public.adventure_trust_trial_players where room_id=p_room_id and user_id<>v_excluded;

  update public.adventure_trust_trial_rooms
  set status='team_selection',excluded_player_id=v_excluded,active_player_ids=v_active,
      last_vote_tie=false,updated_at=now()
  where id=p_room_id;

  return jsonb_build_object('ok',true,'resolved',true,'tie',false,'excluded_player_id',v_excluded,
    'active_player_ids',to_jsonb(v_active));
end;
$$;

create or replace function public.adventure_trust_trial_submit_team(
  p_room_id uuid,
  p_sognatore_ids text[]
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_room public.adventure_trust_trial_rooms;
  v_active_count integer;
  v_my_count integer;
  v_total integer;
  v_submitted integer;
  v_required integer;
  v_ids text[];
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status <> 'team_selection' then raise exception 'TRUST_TRIAL_NOT_SELECTING_TEAM'; end if;
  if not (v_user = any(v_room.active_player_ids)) then raise exception 'PLAYER_NOT_SELECTED_FOR_THIS_TRIAL'; end if;
  if p_sognatore_ids is null then raise exception 'INVALID_SOGNATORE_SELECTION'; end if;

  v_active_count := array_length(v_room.active_player_ids,1);
  v_required := case v_active_count when 1 then 4 when 2 then 2 when 3 then 1 when 4 then 1 else 0 end;
  if v_required=0 then raise exception 'INVALID_TRUST_TRIAL_PARTY_SIZE'; end if;
  if v_active_count=3 then
    -- The three-player party must distribute four slots as 2+1+1.
    select count(*) into v_my_count
    from public.adventure_trust_trial_players
    where room_id=p_room_id and user_id=any(v_room.active_player_ids)
      and cardinality(selected_sognatori)=2;
    if cardinality(p_sognatore_ids) not in (1,2) then raise exception 'THREE_PLAYER_TEAM_MUST_BE_2_PLUS_1_PLUS_1'; end if;
    if cardinality(p_sognatore_ids)=2 and v_my_count>=1 then raise exception 'ONLY_ONE_PLAYER_MAY_SELECT_TWO_SOGNATORI'; end if;
  elsif cardinality(p_sognatore_ids)<>v_required then
    raise exception 'INVALID_SOGNATORE_COUNT_FOR_PARTY_SIZE';
  end if;

  if cardinality(p_sognatore_ids)<>(
    select count(distinct value) from unnest(p_sognatore_ids) as value
  ) then raise exception 'DUPLICATE_SOGNATORE_SELECTION'; end if;
  if exists(select 1 from unnest(p_sognatore_ids) as value where value !~ '^[a-z0-9-]{2,40}$') then
    raise exception 'INVALID_SOGNATORE_ID';
  end if;

  update public.adventure_trust_trial_players
  set selected_sognatori=p_sognatore_ids,updated_at=now()
  where room_id=p_room_id and user_id=v_user;

  select coalesce(sum(cardinality(selected_sognatori)),0),
         count(*) filter(where cardinality(selected_sognatori)>0)
  into v_total,v_submitted
  from public.adventure_trust_trial_players
  where room_id=p_room_id and user_id=any(v_room.active_player_ids);

  if v_submitted < v_active_count then
    return jsonb_build_object('ok',true,'ready',false,'submitted_players',v_submitted,'required_players',v_active_count);
  end if;
  if v_total<>4 then raise exception 'TRUST_TRIAL_REQUIRES_EXACTLY_FOUR_SOGNATORI'; end if;

  update public.adventure_trust_trial_rooms
  set status='battle_ready',updated_at=now()
  where id=p_room_id;

  return jsonb_build_object('ok',true,'ready',true,'team_size',4);
end;
$$;

create or replace function public.adventure_trust_trial_start_battle_internal(
  p_room_id uuid, p_battle_state jsonb, p_owner_map jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_room public.adventure_trust_trial_rooms;
begin
  if coalesce(
    nullif(auth.jwt() ->> 'role', ''),
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  ) <> 'service_role' then
    raise exception 'SERVICE_ROLE_REQUIRED';
  end if;
  select * into v_room from public.adventure_trust_trial_rooms where id = p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status = 'battle' then
    return jsonb_build_object('ok', true, 'already_started', true, 'battle_state', v_room.battle_state);
  end if;
  if v_room.status <> 'battle_ready' then raise exception 'TRUST_TRIAL_NOT_READY'; end if;
  if jsonb_typeof(p_battle_state) is distinct from 'object'
    or jsonb_typeof(p_battle_state->'player_team') is distinct from 'array'
    or jsonb_typeof(p_battle_state->'enemy_team') is distinct from 'array'
    or jsonb_typeof(p_owner_map) is distinct from 'object' then
    raise exception 'INVALID_TRUST_TRIAL_BATTLE_STATE';
  end if;
  if jsonb_array_length(p_battle_state->'player_team') <> 4
    or jsonb_array_length(p_battle_state->'enemy_team') <> 4 then
    raise exception 'INVALID_TRUST_TRIAL_BATTLE_STATE';
  end if;
  update public.adventure_trust_trial_rooms
  set status = 'battle',
      battle_state = p_battle_state || jsonb_build_object('revision', 1, 'turn', 1, 'actions', '{}'::jsonb),
      turn_number = 1, updated_at = clock_timestamp()
  where id = p_room_id;
  return jsonb_build_object('ok', true, 'already_started', false);
end;
$$;

revoke all on function public.adventure_trust_trial_open(uuid,text,text) from public,anon;
revoke all on function public.adventure_trust_trial_vote(uuid,uuid) from public,anon;
revoke all on function public.adventure_trust_trial_submit_team(uuid,text[]) from public,anon;
grant execute on function public.adventure_trust_trial_open(uuid,text,text) to authenticated;
grant execute on function public.adventure_trust_trial_vote(uuid,uuid) to authenticated;
grant execute on function public.adventure_trust_trial_submit_team(uuid,text[]) to authenticated;
revoke all on function public.adventure_trust_trial_start_battle_internal(uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.adventure_trust_trial_start_battle_internal(uuid,jsonb,jsonb) to service_role;
notify pgrst,'reload schema';

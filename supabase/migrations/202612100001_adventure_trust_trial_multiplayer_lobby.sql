-- Multiplayer Trust Gem dungeon trial rooms.
-- Additive, server-authoritative lobby/vote/party-selection foundation.
-- The existing single-player dungeon flow remains untouched until the multiplayer
-- battle client is connected in the next implementation phase.

create table if not exists public.adventure_trust_trial_rooms (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.adventure_world_sessions(id) on delete cascade,
  district_id text not null check (district_id = any(array[
    'demone','robot','natura','nuvola','umano','luce',
    'dolce','marino','orso','mago','salato','amargenta'
  ]::text[])),
  boss_id text not null,
  status text not null default 'team_selection'
    check (status = any(array['team_selection','voting','battle_ready','battle','won','lost','cancelled']::text[])),
  active_player_ids uuid[] not null default '{}',
  excluded_player_id uuid,
  excluded_rotation integer not null default 0,
  turn_number integer not null default 1,
  battle_state jsonb not null default '{}'::jsonb,
  reward_claimed boolean not null default false,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, district_id, id)
);

create unique index if not exists adventure_trust_trial_one_open_per_district
  on public.adventure_trust_trial_rooms(session_id, district_id)
  where status in ('team_selection','voting','battle_ready','battle');

create table if not exists public.adventure_trust_trial_players (
  room_id uuid not null references public.adventure_trust_trial_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  vote_exclude_user_id uuid references auth.users(id) on delete set null,
  selected_sognatori text[] not null default '{}',
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists adventure_trust_trial_players_user_idx
  on public.adventure_trust_trial_players(user_id, updated_at desc);

create or replace function public.adventure_trust_trial_is_member(p_room_id uuid)
returns boolean
language sql
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.adventure_trust_trial_players p
    where p.room_id = p_room_id and p.user_id = auth.uid()
  );
$$;

alter table public.adventure_trust_trial_rooms enable row level security;
alter table public.adventure_trust_trial_players enable row level security;

drop policy if exists adventure_trust_trial_rooms_member_read on public.adventure_trust_trial_rooms;
create policy adventure_trust_trial_rooms_member_read
  on public.adventure_trust_trial_rooms for select to authenticated
  using (public.adventure_trust_trial_is_member(id));

drop policy if exists adventure_trust_trial_players_member_read on public.adventure_trust_trial_players;
create policy adventure_trust_trial_players_member_read
  on public.adventure_trust_trial_players for select to authenticated
  using (public.adventure_trust_trial_is_member(room_id));

revoke all on public.adventure_trust_trial_rooms from anon, authenticated;
revoke all on public.adventure_trust_trial_players from anon, authenticated;
grant select on public.adventure_trust_trial_rooms, public.adventure_trust_trial_players to authenticated;
revoke all on function public.adventure_trust_trial_is_member(uuid) from public, anon;
grant execute on function public.adventure_trust_trial_is_member(uuid) to authenticated;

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
    and status in ('team_selection','voting','battle_ready','battle')
  order by created_at desc limit 1 for update;
  if v_existing is not null then
    if not exists(select 1 from public.adventure_trust_trial_players where room_id=v_existing and user_id=v_user) then
      raise exception 'TRUST_TRIAL_ALREADY_IN_PROGRESS';
    end if;
    return jsonb_build_object('ok',true,'room_id',v_existing,'resumed',true);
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
    case when v_member_count = 5 then 'voting' else 'team_selection' end,
    case when v_member_count = 5 then '{}'::uuid[] else v_members end,
    v_user
  ) returning * into v_room;

  insert into public.adventure_trust_trial_players(room_id,user_id)
  select v_room.id, member_id from unnest(v_members) as member_id;

  return jsonb_build_object(
    'ok',true,'room_id',v_room.id,'resumed',false,
    'status',v_room.status,'player_count',v_member_count,
    'players',to_jsonb(v_members)
  );
end;
$$;

create or replace function public.adventure_trust_trial_vote(
  p_room_id uuid,
  p_exclude_user_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_room public.adventure_trust_trial_rooms;
  v_count integer;
  v_votes integer;
  v_tie_count integer;
  v_excluded uuid;
  v_active uuid[];
  v_rotation integer;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status <> 'voting' then raise exception 'TRUST_TRIAL_NOT_IN_VOTING'; end if;
  if not exists(select 1 from public.adventure_trust_trial_players where room_id=p_room_id and user_id=v_user) then
    raise exception 'NOT_A_TRUST_TRIAL_MEMBER';
  end if;
  if p_exclude_user_id is null or not exists(
    select 1 from public.adventure_trust_trial_players
    where room_id=p_room_id and user_id=p_exclude_user_id
  ) then raise exception 'INVALID_TRUST_TRIAL_VOTE'; end if;

  update public.adventure_trust_trial_players
  set vote_exclude_user_id=p_exclude_user_id,updated_at=now()
  where room_id=p_room_id and user_id=v_user;

  select count(*) into v_count from public.adventure_trust_trial_players where room_id=p_room_id;
  select count(*) into v_votes from public.adventure_trust_trial_players
    where room_id=p_room_id and vote_exclude_user_id is not null;
  if v_votes < v_count then
    return jsonb_build_object('ok',true,'resolved',false,'votes',v_votes,'required',v_count);
  end if;

  -- Majority wins. On a tie, rotate deterministically from the previously
  -- excluded participant so the same player is not repeatedly left out.
  select count(*) into v_tie_count
  from (
    select vote_exclude_user_id, count(*) as total
    from public.adventure_trust_trial_players
    where room_id=p_room_id
    group by vote_exclude_user_id
    having count(*) = (
      select max(c) from (
        select count(*) c from public.adventure_trust_trial_players
        where room_id=p_room_id group by vote_exclude_user_id
      ) totals
    )
  ) tied;

  if v_tie_count=1 then
    select vote_exclude_user_id into v_excluded
    from public.adventure_trust_trial_players
    where room_id=p_room_id
    group by vote_exclude_user_id
    order by count(*) desc limit 1;
  else
    v_rotation:=v_room.excluded_rotation;
    select user_id into v_excluded
    from public.adventure_trust_trial_players
    where room_id=p_room_id
    order by
      case when user_id=v_room.excluded_player_id then 1 else 0 end,
      ((row_number() over (order by joined_at,user_id) + v_rotation) % v_count)
    limit 1;
  end if;

  select array_agg(user_id order by joined_at,user_id)
  into v_active
  from public.adventure_trust_trial_players
  where room_id=p_room_id and user_id<>v_excluded;

  update public.adventure_trust_trial_rooms
  set status='team_selection',
      excluded_player_id=v_excluded,
      active_player_ids=v_active,
      excluded_rotation=excluded_rotation+1,
      updated_at=now()
  where id=p_room_id;

  return jsonb_build_object(
    'ok',true,'resolved',true,'excluded_player_id',v_excluded,
    'active_player_ids',to_jsonb(v_active)
  );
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

create or replace function public.adventure_trust_trial_cancel(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_room public.adventure_trust_trial_rooms;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.created_by<>v_user and not exists(
    select 1 from public.adventure_world_sessions s
    where s.id=v_room.session_id and s.host_id=v_user
  ) then raise exception 'ONLY_TRIAL_CREATOR_OR_SESSION_HOST';
  end if;
  if v_room.status not in ('team_selection','voting','battle_ready') then raise exception 'TRUST_TRIAL_CANNOT_BE_CANCELLED';
  end if;
  update public.adventure_trust_trial_rooms set status='cancelled',updated_at=now() where id=p_room_id;
  return true;
end;
$$;

revoke all on function public.adventure_trust_trial_open(uuid,text,text) from public,anon;
revoke all on function public.adventure_trust_trial_vote(uuid,uuid) from public,anon;
revoke all on function public.adventure_trust_trial_submit_team(uuid,text[]) from public,anon;
revoke all on function public.adventure_trust_trial_cancel(uuid) from public,anon;
grant execute on function public.adventure_trust_trial_open(uuid,text,text) to authenticated;
grant execute on function public.adventure_trust_trial_vote(uuid,uuid) to authenticated;
grant execute on function public.adventure_trust_trial_submit_team(uuid,text[]) to authenticated;
grant execute on function public.adventure_trust_trial_cancel(uuid) to authenticated;

notify pgrst, 'reload schema';

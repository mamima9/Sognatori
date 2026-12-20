-- City XIV: preserve stale-roster phase reconciliation, waiting-lobby cleanup,
-- host handoff on leave, and wall-clock zone advancement after migration 280007.
-- Apply after 202611280007_cityxiv_wall_clock_freshness.sql.
-- This repair re-applies the source-reviewed logic from 280001-280004 with
-- clock_timestamp() in freshness-sensitive RPCs so 280007 does not regress it.

-- City XIV: stale-host takeover and stale-member-safe zone advancement.
-- This migration is incremental and can be applied after 202611270001_cityxiv_online_coop.sql.

create or replace function public.cityxiv_advance(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $cityxiv_advance$
declare
  v_user uuid:=auth.uid();
  v_room public.cityxiv_rooms;
  v_state jsonb;
  v_stage integer;
  v_enemy jsonb;
  v_next integer;
  v_players jsonb;
  v_key text;
  v_member jsonb;
  v_host_seen timestamptz;
  v_active_count integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;

  -- Room-first lock order, consistent with heartbeat/action/phase RPCs.
  select * into v_room from public.cityxiv_rooms where id=p_room_id for update;
  if not found or v_room.status<>'playing' then raise exception 'Room not active'; end if;

  update public.cityxiv_room_players
    set last_seen=clock_timestamp()
    where room_id=p_room_id and user_id=v_user;
  if not found then raise exception 'Not a room member'; end if;

  -- Permit a fresh member to take over zone advancement only after the
  -- existing host's heartbeat has gone stale (or the host row is absent).
  if v_room.host_id<>v_user then
    select last_seen into v_host_seen
      from public.cityxiv_room_players
      where room_id=p_room_id and user_id=v_room.host_id;
    if v_host_seen is not null and v_host_seen>clock_timestamp()-interval '90 seconds' then
      raise exception 'Host only';
    end if;
    update public.cityxiv_rooms
      set host_id=v_user,updated_at=clock_timestamp()
      where id=p_room_id and host_id=v_room.host_id;
  end if;

  select count(*) into v_active_count
    from public.cityxiv_room_players
    where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds';
  if v_active_count<1 or v_active_count>5 then raise exception 'No active party'; end if;

  v_state:=v_room.game_state;
  v_stage:=coalesce((v_state->>'stage')::integer,0);
  v_enemy:=v_state->'enemy';

  if coalesce(v_state->>'phase','players')<>'players' then
    raise exception 'Wait for the enemy phase to resolve';
  end if;
  if coalesce((v_state->>'lost')::boolean,false) then raise exception 'Party defeated'; end if;
  if coalesce((v_state->>'won')::boolean,false) then raise exception 'Expedition already completed'; end if;

  -- Only fresh active members must have completed/reset the previous round.
  for v_key in
    select user_id::text from public.cityxiv_room_players
    where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds'
  loop
    v_member:=coalesce(v_state->'players','{}'::jsonb)->v_key;
    if v_member is null or coalesce((v_member->>'actions_used')::integer,0)<>0 then
      raise exception 'Finish the round before advancing zones';
    end if;
  end loop;

  if v_stage=0 then
    -- The Piazza cannot be skipped after the objectives are met early:
    -- require the first full 3-action round and its automatic enemy phase.
    if coalesce((v_state->>'round')::integer,1)<2 then
      raise exception 'Complete the first three-action round before advancing';
    end if;
    if coalesce((v_state->>'clues')::integer,0)<2
       or not coalesce((v_state->'flags'->>'explored_stage_0')::boolean,false) then
      raise exception 'Piazza: explore and gather two clues';
    end if;
  elsif v_stage in (1,2) then
    if not coalesce((v_state->'flags'->>('explored_stage_'||v_stage))::boolean,false)
       or v_enemy is null or coalesce((v_enemy->>'hp')::integer,0)>0 then
      raise exception 'Explore and clear the stage encounter';
    end if;
  elsif v_stage=3 then
    if v_enemy is null or coalesce((v_enemy->>'hp')::integer,0)>0 then
      raise exception 'Defeat the Seal';
    end if;
    v_state:=jsonb_set(v_state,'{won}',to_jsonb(true),true);
    v_state:=jsonb_set(v_state,'{coins}',to_jsonb(coalesce((v_state->>'coins')::integer,0)+100),true);
    v_players:=coalesce(v_state->'players','{}'::jsonb);
    for v_key,v_member in select key,value from jsonb_each(v_players) loop
      v_member:=jsonb_set(v_member,'{xp}',to_jsonb(coalesce((v_member->>'xp')::integer,0)+100),true);
      v_players:=jsonb_set(v_players,array[v_key],v_member,true);
    end loop;
    v_state:=jsonb_set(v_state,'{players}',v_players,true);
    update public.cityxiv_rooms set status='finished',game_state=v_state,updated_at=clock_timestamp() where id=v_room.id;
    return v_state;
  else
    raise exception 'Invalid zone stage';
  end if;

  v_next:=v_stage+1;
  v_state:=jsonb_set(v_state,'{stage}',to_jsonb(v_next),true);
  v_state:=jsonb_set(v_state,'{phase}',to_jsonb('players'),true);
  v_state:=jsonb_set(v_state,'{zone_progress}',to_jsonb(0),true);
  v_state:=jsonb_set(v_state,'{enemy}','null'::jsonb,true);

  -- A stage boundary resets stale and active round counters alike so a
  -- reconnecting player cannot carry old actions into the newly unlocked zone.
  v_players:=coalesce(v_state->'players','{}'::jsonb);
  for v_key,v_member in select key,value from jsonb_each(v_players) loop
    v_member:=jsonb_set(v_member,'{actions_used}',to_jsonb(0),true);
    v_member:=jsonb_set(v_member,'{guard}',to_jsonb(false),true);
    v_players:=jsonb_set(v_players,array[v_key],v_member,true);
  end loop;
  v_state:=jsonb_set(v_state,'{players}',v_players,true);

  if v_next=3 then
    v_state:=jsonb_set(v_state,'{phase}',to_jsonb('prep'),true);
    v_state:=jsonb_set(v_state,'{prep_ready}','{}'::jsonb,true);
  end if;
  update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp() where id=v_room.id;
  return v_state;
end $cityxiv_advance$;

revoke all on function public.cityxiv_advance(uuid) from public;
grant execute on function public.cityxiv_advance(uuid) to authenticated;


-- City XIV: reconcile the three-action phase during heartbeats.
-- This closes the stale-member stall: when a member falls outside the 90s
-- freshness window, the remaining active roster can complete the phase even
-- if nobody can submit another action to trigger the action RPC's phase check.

create or replace function public.cityxiv_ping(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path=public,pg_temp
as $cityxiv_ping$
declare
  v_user uuid:=auth.uid();
  v_room public.cityxiv_rooms;
  v_host_seen timestamptz;
  v_next uuid;
  v_state jsonb;
  v_member jsonb;
  v_key text;
  v_active_count integer;
  v_all_done boolean;
begin
  if v_user is null then raise exception 'Authentication required'; end if;

  -- Room-first lock order, shared with action/phase/leave RPCs.
  select * into v_room from public.cityxiv_rooms where id=p_room_id for update;
  if not found then raise exception 'Room not found'; end if;

  update public.cityxiv_room_players
    set last_seen=clock_timestamp()
    where room_id=p_room_id and user_id=v_user;
  if not found then raise exception 'Not a room member'; end if;

  select last_seen into v_host_seen
    from public.cityxiv_room_players
    where room_id=p_room_id and user_id=v_room.host_id;

  if v_room.host_id<>v_user and (v_host_seen is null or v_host_seen<clock_timestamp()-interval '90 seconds') then
    select user_id into v_next
      from public.cityxiv_room_players
      where room_id=p_room_id and user_id<>v_room.host_id
        and last_seen>clock_timestamp()-interval '90 seconds'
      order by last_seen desc,joined_at
      limit 1;
    if v_next is not null then
      update public.cityxiv_rooms set host_id=v_next,updated_at=clock_timestamp()
        where id=p_room_id;
    end if;
  end if;

  -- Heartbeat is also the phase-reconciliation trigger. When all fresh members
  -- have locked exactly three actions, move to the enemy phase atomically.
  if v_room.status='playing'
     and coalesce(v_room.game_state->>'phase','players')='players'
     and not coalesce((v_room.game_state->>'lost')::boolean,false)
     and not coalesce((v_room.game_state->>'won')::boolean,false) then
    v_state:=v_room.game_state;
    select count(*) into v_active_count
      from public.cityxiv_room_players
      where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds';
    v_all_done:=v_active_count>0;
    for v_key in
      select user_id::text
      from public.cityxiv_room_players
      where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds'
    loop
      v_member:=coalesce(v_state->'players','{}'::jsonb)->v_key;
      if v_member is null or coalesce((v_member->>'actions_used')::integer,0)<3 then
        v_all_done:=false;
        exit;
      end if;
    end loop;
    if v_all_done then
      v_state:=jsonb_set(v_state,'{phase}',to_jsonb('enemy'),true);
      update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp()
        where id=p_room_id;
    end if;
  end if;

  return true;
end
$cityxiv_ping$;

revoke all on function public.cityxiv_ping(uuid) from public;
grant execute on function public.cityxiv_ping(uuid) to authenticated;


-- City XIV: prune stale reservations only while a room is waiting.
-- Live expeditions retain disconnected member rows/state for reconnect.

create or replace function public.cityxiv_join_room(p_room_code text,p_player_name text,p_character_id text)
returns uuid
language plpgsql
security definer
set search_path=public,pg_temp
as $cityxiv_join_room$
declare
  v_user uuid:=auth.uid();
  v_room public.cityxiv_rooms;
  v_existing boolean:=false;
  v_count integer;
  v_state jsonb;
  v_name text;
  v_stale_ids uuid[];
  v_stale uuid;
  v_host_seen timestamptz;
  v_next uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if public.cityxiv_character_stats(p_character_id) is null then raise exception 'Invalid Sognatore'; end if;
  v_name:=left(coalesce(nullif(trim(p_player_name),''),'Player'),32);

  -- Serialize joins and stale cleanup with the room lock.
  select * into v_room
  from public.cityxiv_rooms
  where room_code=upper(trim(p_room_code))
    and status='waiting'
    and expires_at>clock_timestamp()
  for update;
  if not found then raise exception 'Room not found or already started'; end if;

  -- Refresh a returning member first so their own reservation is never pruned.
  update public.cityxiv_room_players
    set last_seen=clock_timestamp()
    where room_id=v_room.id and user_id=v_user;
  v_existing:=found;

  -- Only waiting rooms are cleaned. Disconnected expedition members are kept
  -- in playing rooms so resume/heartbeat can restore their saved state.
  select array_agg(user_id) into v_stale_ids
  from public.cityxiv_room_players
  where room_id=v_room.id
    and user_id<>v_user
    and last_seen<=clock_timestamp()-interval '90 seconds';

  v_state:=coalesce(v_room.game_state,'{}'::jsonb);
  if v_stale_ids is not null then
    foreach v_stale in array v_stale_ids loop
      v_state:=jsonb_set(
        v_state,
        '{players}',
        coalesce(v_state->'players','{}'::jsonb)-v_stale::text,
        true
      );
    end loop;

    delete from public.cityxiv_room_players
    where room_id=v_room.id and user_id=any(v_stale_ids);
  end if;

  -- If the host reservation was stale/absent, elect the freshest remaining
  -- member; if nobody remains, the incoming member becomes host.
  select last_seen into v_host_seen
  from public.cityxiv_room_players
  where room_id=v_room.id and user_id=v_room.host_id;

  if v_room.host_id<>v_user
     and (v_host_seen is null or v_host_seen<=clock_timestamp()-interval '90 seconds') then
    select user_id into v_next
    from public.cityxiv_room_players
    where room_id=v_room.id
      and user_id<>v_room.host_id
      and last_seen>clock_timestamp()-interval '90 seconds'
    order by last_seen desc,joined_at asc
    limit 1;
    if v_next is null then v_next:=v_user; end if;
  else
    v_next:=v_room.host_id;
  end if;

  if not v_existing then
    select count(*) into v_count
    from public.cityxiv_room_players
    where room_id=v_room.id and last_seen>clock_timestamp()-interval '90 seconds';
    if v_count>=v_room.max_players then raise exception 'Room is full'; end if;

    insert into public.cityxiv_room_players(room_id,user_id,player_name,character_id,ready)
    values(v_room.id,v_user,v_name,p_character_id,false);

    v_state:=jsonb_set(
      v_state,
      '{players}',
      coalesce(v_state->'players','{}'::jsonb)||jsonb_build_object(
        v_user::text,
        jsonb_build_object(
          'active',p_character_id,'bench',null,'hp',20,'bench_hp',20,
          'actions_used',0,'guard',false,'xp',0,'level',1,
          'equipment',jsonb_build_object('weapon',false,'armor',false,'amulet',false)
        )
      ),
      true
    );
  end if;

  update public.cityxiv_rooms
    set host_id=v_next,game_state=v_state,updated_at=clock_timestamp()
    where id=v_room.id;

  return v_room.id;
end
$cityxiv_join_room$;

revoke all on function public.cityxiv_join_room(text,text,text) from public,anon;
grant execute on function public.cityxiv_join_room(text,text,text) to authenticated;


-- City XIV: choose a fresh host when a member explicitly leaves.
-- If the current host leaves or is already stale, prefer the freshest active
-- remaining member; only fall back to the oldest persisted member when nobody
-- has a fresh heartbeat. Room-first locking is shared with co-op RPCs.

create or replace function public.cityxiv_leave_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path=public,pg_temp
as $cityxiv_leave_room$
declare
  v_user uuid:=auth.uid();
  v_room public.cityxiv_rooms;
  v_next uuid;
  v_state jsonb;
  v_players jsonb;
  v_ready jsonb;
  v_host_seen timestamptz;
  v_count integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;

  select * into v_room
  from public.cityxiv_rooms
  where id=p_room_id
  for update;
  if not found
     or not exists(select 1 from public.cityxiv_room_players where room_id=p_room_id and user_id=v_user) then
    return true;
  end if;

  delete from public.cityxiv_room_players
  where room_id=p_room_id and user_id=v_user;

  select count(*) into v_count
  from public.cityxiv_room_players
  where room_id=p_room_id;
  if v_count=0 then
    delete from public.cityxiv_rooms where id=p_room_id;
    return true;
  end if;

  select last_seen into v_host_seen
  from public.cityxiv_room_players
  where room_id=p_room_id and user_id=v_room.host_id;

  -- A leaving host, or a host whose reservation is already stale/missing,
  -- should not transfer authority to an offline member when a fresh one exists.
  if v_room.host_id=v_user
     or v_host_seen is null
     or v_host_seen<=clock_timestamp()-interval '90 seconds' then
    select user_id into v_next
    from public.cityxiv_room_players
    where room_id=p_room_id
      and last_seen>clock_timestamp()-interval '90 seconds'
    order by last_seen desc,joined_at asc
    limit 1;

    if v_next is null then
      select user_id into v_next
      from public.cityxiv_room_players
      where room_id=p_room_id
      order by joined_at asc
      limit 1;
    end if;

    update public.cityxiv_rooms
      set host_id=v_next,updated_at=clock_timestamp()
      where id=p_room_id;
  end if;

  v_state:=coalesce(v_room.game_state,'{}'::jsonb);
  v_players:=case when jsonb_typeof(v_state->'players')='object'
    then v_state->'players' else '{}'::jsonb end;
  v_state:=jsonb_set(v_state,'{players}',v_players-v_user::text,true);

  v_ready:=case when jsonb_typeof(v_state->'prep_ready')='object'
    then v_state->'prep_ready' else '{}'::jsonb end;
  v_state:=jsonb_set(v_state,'{prep_ready}',v_ready-v_user::text,true);

  update public.cityxiv_rooms
    set game_state=v_state,updated_at=clock_timestamp()
    where id=p_room_id;

  return true;
end
$cityxiv_leave_room$;

revoke all on function public.cityxiv_leave_room(uuid) from public,anon;
grant execute on function public.cityxiv_leave_room(uuid) to authenticated;

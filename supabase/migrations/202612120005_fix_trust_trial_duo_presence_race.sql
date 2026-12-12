-- Allow the Trust Trial to start in solo mode when only one player is
-- currently online in the adventure session. Two online players still use
-- the cooperative lobby and must both interact with the Guardian.

create or replace function public.adventure_trust_trial_open(
  p_session_id uuid, p_district_id text, p_boss_id text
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
  v_existing uuid;
  v_member_count integer;
  v_interacted_count integer;
  v_online_count integer;
  v_active_ids uuid[];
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
    else null
  end;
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
  ) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world->>'city_id','') is distinct from p_district_id then
    raise exception 'AVVENTURA_DISTRICT_MISMATCH';
  end if;

  -- Refresh the caller's presence before counting connected players.
  update public.adventure_world_players
  set last_seen = clock_timestamp()
  where session_id = p_session_id and user_id = v_user;

  select count(*) into v_online_count
  from public.adventure_world_players
  where session_id = p_session_id
    and last_seen > clock_timestamp() - interval '90 seconds';

  select id into v_existing
  from public.adventure_trust_trial_rooms
  where session_id = p_session_id
    and district_id = p_district_id
    and status in ('waiting_for_players','team_selection','battle_ready','battle','resolving')
  order by created_at desc
  limit 1
  for update;

  if v_existing is not null then
    select count(*) into v_member_count
    from public.adventure_trust_trial_players
    where room_id = v_existing;

    if not exists (
      select 1 from public.adventure_trust_trial_players
      where room_id = v_existing and user_id = v_user
    ) then
      if (select status from public.adventure_trust_trial_rooms where id = v_existing) <> 'waiting_for_players'
        or (v_member_count >= 2 and v_online_count > 1) then
        raise exception 'TRUST_TRIAL_ALREADY_IN_PROGRESS';
      end if;
      insert into public.adventure_trust_trial_players(room_id,user_id,interacted_at)
      values(v_existing,v_user,now())
      on conflict (room_id,user_id) do update
        set interacted_at = coalesce(adventure_trust_trial_players.interacted_at, now()),
            updated_at = now();
    else
      update public.adventure_trust_trial_players
      set interacted_at = coalesce(interacted_at,now()), updated_at = now()
      where room_id = v_existing and user_id = v_user;
    end if;

    -- Recount AFTER a possible insert: presence can be stale for a few
    -- seconds, but room membership is authoritative for solo vs co-op.
    select count(*) into v_member_count
    from public.adventure_trust_trial_players
    where room_id = v_existing;

    if v_member_count = 1 and v_online_count <= 1 then
      -- A solo run is allowed only when the room truly has one member.
      update public.adventure_trust_trial_rooms
      set status = 'team_selection',
          active_player_ids = array[v_user]::uuid[],
          updated_at = now()
      where id = v_existing and status = 'waiting_for_players';
    elsif v_member_count >= 2 then
      select count(*) into v_interacted_count
      from public.adventure_trust_trial_players
      where room_id = v_existing and interacted_at is not null;

      if v_interacted_count >= 2 then
        select array_agg(user_id order by user_id) into v_active_ids
        from public.adventure_trust_trial_players
        where room_id = v_existing and interacted_at is not null;

        update public.adventure_trust_trial_rooms
        set status = 'team_selection',
            active_player_ids = coalesce(v_active_ids, active_player_ids),
            updated_at = now()
        where id = v_existing and status = 'waiting_for_players';
      end if;
    end if;

    select * into v_room
    from public.adventure_trust_trial_rooms
    where id = v_existing;

    select count(*) into v_member_count
    from public.adventure_trust_trial_players
    where room_id = v_existing;

    select count(*) into v_interacted_count
    from public.adventure_trust_trial_players
    where room_id = v_existing and interacted_at is not null;

    return jsonb_build_object(
      'ok',true,
      'room_id',v_existing,
      'resumed',true,
      'status',v_room.status,
      'player_count',v_member_count,
      'interacted_count',v_interacted_count,
      'online_count',v_online_count
    );
  end if;

  insert into public.adventure_trust_trial_rooms(
    session_id,district_id,boss_id,status,active_player_ids,created_by
  ) values (
    p_session_id,p_district_id,p_boss_id,
    case when v_online_count <= 1 then 'team_selection' else 'waiting_for_players' end,
    array[v_user]::uuid[],
    v_user
  )
  returning * into v_room;

  insert into public.adventure_trust_trial_players(room_id,user_id,interacted_at)
  values(v_room.id,v_user,now());

  return jsonb_build_object(
    'ok',true,
    'room_id',v_room.id,
    'resumed',false,
    'status',v_room.status,
    'player_count',1,
    'interacted_count',1,
    'online_count',v_online_count
  );
end;
$$;

revoke all on function public.adventure_trust_trial_open(uuid,text,text) from public, anon;
grant execute on function public.adventure_trust_trial_open(uuid,text,text) to authenticated;
notify pgrst, 'reload schema';

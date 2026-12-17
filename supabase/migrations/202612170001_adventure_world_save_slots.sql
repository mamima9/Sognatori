-- Persistent shared Adventure save slots (five per player).
-- A save stores the complete shared session and its player positions. Participants
-- listed in the snapshot can see and restore the same save from their own account.

create table if not exists public.adventure_world_save_slots (
  owner_id uuid not null references auth.users(id) on delete cascade,
  slot_number integer not null check (slot_number between 1 and 5),
  session_id uuid not null,
  title text not null default 'Il mio mondo',
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  saved_at timestamptz not null default now(),
  primary key (owner_id, slot_number)
);

alter table public.adventure_world_save_slots enable row level security;
revoke all on table public.adventure_world_save_slots from anon, authenticated;

create or replace function public.adventure_world_save_slot(p_slot_number integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_session public.adventure_world_sessions;
  v_players jsonb;
  v_snapshot jsonb;
  v_title text;
  v_player_count integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_slot_number is null or p_slot_number not between 1 and 5 then
    raise exception 'Save slot must be between 1 and 5';
  end if;

  select * into v_session
  from public.adventure_world_sessions
  where id = (
    select p.session_id
    from public.adventure_world_players p
    join public.adventure_world_sessions s on s.id = p.session_id
    where p.user_id = v_user and s.status = 'playing'
    order by p.last_seen desc
    limit 1
  )
  for update;

  if not found then raise exception 'No active Adventure world to save'; end if;
  if not exists (
    select 1 from public.adventure_world_players
    where session_id = v_session.id and user_id = v_user
  ) then raise exception 'Not a member of this Adventure world'; end if;

  select coalesce(jsonb_agg(to_jsonb(p) order by p.joined_at), '[]'::jsonb)
  into v_players
  from public.adventure_world_players p
  where p.session_id = v_session.id;

  v_player_count := jsonb_array_length(v_players);
  v_title := coalesce(nullif(v_session.world_state->>'city_id',''), 'Mondo Avventura');
  v_snapshot := jsonb_build_object(
    'schema_version', 1,
    'session', to_jsonb(v_session),
    'players', v_players
  );

  -- Mirror the same shared world save into the same slot for every player.
  -- Each participant therefore sees one consistent set of five slots.
  for v_player in
    select value from jsonb_array_elements(v_players)
  loop
    if exists (select 1 from auth.users where id = (v_player->>'user_id')::uuid) then
      insert into public.adventure_world_save_slots(owner_id, slot_number, session_id, title, snapshot, saved_at)
      values ((v_player->>'user_id')::uuid, p_slot_number, v_session.id, v_title, v_snapshot, now())
      on conflict (owner_id, slot_number) do update
        set session_id = excluded.session_id,
            title = excluded.title,
            snapshot = excluded.snapshot,
            saved_at = excluded.saved_at;
    end if;
  end loop;

  -- Saved worlds do not expire after the normal 24-hour session lease.
  update public.adventure_world_sessions
  set expires_at = now() + interval '10 years', updated_at = now()
  where id = v_session.id;

  return jsonb_build_object(
    'slot_number', p_slot_number,
    'title', v_title,
    'saved_at', now(),
    'session_id', v_session.id,
    'player_count', v_player_count
  );
end
$$;

create or replace function public.adventure_world_list_save_slots()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'slot_number', s.slot_number,
        'title', s.title,
        'saved_at', s.saved_at,
        'session_id', s.session_id,
        'player_count', jsonb_array_length(coalesce(s.snapshot->'players','[]'::jsonb)),
        'city_id', s.snapshot->'session'->'world_state'->>'city_id',
        'shared', s.owner_id <> auth.uid()
      ) order by s.slot_number
    ),
    '[]'::jsonb
  )
  from public.adventure_world_save_slots s
  where s.owner_id = auth.uid()
$$;

create or replace function public.adventure_world_load_slot(p_slot_number integer)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_save public.adventure_world_save_slots;
  v_session_json jsonb;
  v_player jsonb;
  v_session_id uuid;
  v_host_id uuid;
  v_room_code text;
  v_existing boolean;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_slot_number is null or p_slot_number not between 1 and 5 then
    raise exception 'Save slot must be between 1 and 5';
  end if;

  select * into v_save
  from public.adventure_world_save_slots s
  where s.slot_number = p_slot_number
    and s.owner_id = v_user
  order by s.saved_at desc
  limit 1;

  if not found then raise exception 'Save slot not found or access denied'; end if;

  v_session_json := v_save.snapshot->'session';
  v_session_id := (v_session_json->>'id')::uuid;
  v_host_id := coalesce(nullif(v_session_json->>'host_id','')::uuid, v_user);

  if not exists (select 1 from auth.users where id = v_host_id) then
    v_host_id := v_user;
  end if;

  select exists(select 1 from public.adventure_world_sessions where id = v_session_id)
  into v_existing;

  if v_existing then
    update public.adventure_world_sessions
    set host_id = v_host_id,
        max_players = greatest(1, least(5, coalesce((v_session_json->>'max_players')::integer, 5))),
        status = 'playing',
        world_state = coalesce(v_session_json->'world_state', '{}'::jsonb),
        updated_at = now(),
        expires_at = now() + interval '10 years'
    where id = v_session_id;
  else
    v_room_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    insert into public.adventure_world_sessions(
      id, room_code, host_id, max_players, status, world_state, created_at, updated_at, expires_at
    )
    values (
      v_session_id,
      v_room_code,
      v_host_id,
      greatest(1, least(5, coalesce((v_session_json->>'max_players')::integer, 5))),
      'playing',
      coalesce(v_session_json->'world_state', '{}'::jsonb),
      coalesce((v_session_json->>'created_at')::timestamptz, now()),
      now(),
      now() + interval '10 years'
    );
  end if;

  for v_player in
    select value from jsonb_array_elements(coalesce(v_save.snapshot->'players','[]'::jsonb))
  loop
    if exists (select 1 from auth.users where id = (v_player->>'user_id')::uuid) then
      insert into public.adventure_world_players(
        session_id, user_id, player_name, character_id, ready, position,
        position_updated_at, joined_at, last_seen
      )
      values (
        v_session_id,
        (v_player->>'user_id')::uuid,
        left(coalesce(nullif(v_player->>'player_name',''), 'Player'), 32),
        v_player->>'character_id',
        coalesce((v_player->>'ready')::boolean, true),
        coalesce(v_player->'position', '{"x":0,"y":0,"z":3,"yaw":0}'::jsonb),
        now(),
        coalesce((v_player->>'joined_at')::timestamptz, now()),
        now()
      )
      on conflict (session_id, user_id) do update
        set player_name = excluded.player_name,
            character_id = excluded.character_id,
            ready = excluded.ready,
            position = excluded.position,
            position_updated_at = now(),
            last_seen = now();
    end if;
  end loop;

  if not exists (
    select 1 from public.adventure_world_players
    where session_id = v_session_id and user_id = v_user
  ) then
    raise exception 'Your player is not part of this saved world';
  end if;

  return v_session_id;
end
$$;

revoke all on function public.adventure_world_save_slot(integer) from public, anon;
revoke all on function public.adventure_world_list_save_slots() from public, anon;
revoke all on function public.adventure_world_load_slot(integer) from public, anon;
grant execute on function public.adventure_world_save_slot(integer) to authenticated;
grant execute on function public.adventure_world_list_save_slots() to authenticated;
grant execute on function public.adventure_world_load_slot(integer) to authenticated;

-- Recover a recently played world even if its old 24-hour lease elapsed.
-- This is intentionally limited to the last 30 days and never revives closed worlds.
create or replace function public.adventure_world_resume_session()
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_session_id uuid;
begin
  if auth.uid() is null then return null; end if;

  select p.session_id into v_session_id
  from public.adventure_world_players p
  join public.adventure_world_sessions s on s.id = p.session_id
  where p.user_id = auth.uid()
    and s.status in ('waiting','playing')
    and p.last_seen > now() - interval '30 days'
  order by p.last_seen desc
  limit 1;

  if v_session_id is not null then
    update public.adventure_world_sessions
    set expires_at = now() + interval '24 hours',
        updated_at = now()
    where id = v_session_id;
  end if;

  return v_session_id;
end
$$;

revoke all on function public.adventure_world_resume_session() from public, anon;
grant execute on function public.adventure_world_resume_session() to authenticated;

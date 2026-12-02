-- Unified Avventura: additive realtime session foundation (1–5 players).
-- This migration deliberately does not alter City XIV tables or card ownership.

create or replace function public.adventure_world_valid_character(p_character_id text)
returns boolean
language sql
immutable
parallel safe
set search_path = public, pg_temp
as $$
  select coalesce(p_character_id = any (array[
    'adlimago','cancucc','eroe','nuvobetta','scroccospell','deb','aragostino','sparkly',
    'nina','taomarco','riwupido','fourmori','ginza','dragociocco','tinia','uesditti',
    'fierononno','long','pepe','cillymbu','pequeno','cenere','icepadel','pirimar',
    'spinoff','toasty','shoboshi','eriiro','elmas','ring-ape','chino','ponte',
    'roccota','slurpo','riwi','torosucco','crunchypat','talamos','zibelle','pingcake',
    'lattelo','muccanza','cardinero','belligonghi-umami','flame','cocconn','dodo',
    'flypork','patatos','tartadino','moci-moci','piocino','talpitrippa','ripple',
    'cervio','gunvallo','rullino','biglia','brama','lumen','ponce','sanlegno','trix','vudele'
  ]::text[]), false)
$$;

create table if not exists public.adventure_world_sessions (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[A-Z0-9]{6}$'),
  host_id uuid not null references auth.users(id) on delete cascade,
  max_players integer not null check (max_players between 1 and 5),
  status text not null default 'waiting' check (status in ('waiting','playing','closed')),
  world_state jsonb not null default '{"schema_version":1,"zone":"piazza-lanterne","revision":0,"flags":{},"quests":{}}'::jsonb
    check (jsonb_typeof(world_state) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);

create table if not exists public.adventure_world_players (
  session_id uuid not null references public.adventure_world_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_name text not null check (char_length(player_name) between 1 and 32),
  character_id text not null check (public.adventure_world_valid_character(character_id)),
  ready boolean not null default false,
  position jsonb not null default '{"x":0,"y":0,"z":3,"yaw":0}'::jsonb
    check (jsonb_typeof(position) = 'object'),
  position_updated_at timestamptz,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (session_id, user_id)
);

create index if not exists adventure_world_players_user_idx
  on public.adventure_world_players(user_id, last_seen desc);
create index if not exists adventure_world_sessions_expiry_idx
  on public.adventure_world_sessions(expires_at);

create or replace function public.adventure_world_is_member(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.adventure_world_players p
    where p.session_id = p_session_id
      and p.user_id = auth.uid()
  )
$$;

alter table public.adventure_world_sessions enable row level security;
alter table public.adventure_world_players enable row level security;

drop policy if exists adventure_world_sessions_member_read on public.adventure_world_sessions;
create policy adventure_world_sessions_member_read
  on public.adventure_world_sessions
  for select to authenticated
  using (public.adventure_world_is_member(id));

drop policy if exists adventure_world_players_member_read on public.adventure_world_players;
create policy adventure_world_players_member_read
  on public.adventure_world_players
  for select to authenticated
  using (public.adventure_world_is_member(session_id));

revoke all on table public.adventure_world_sessions from anon, authenticated;
revoke all on table public.adventure_world_players from anon, authenticated;
grant select on table public.adventure_world_sessions, public.adventure_world_players to authenticated;

create or replace function public.adventure_world_create_session(
  p_player_name text,
  p_character_id text,
  p_max_players integer default 5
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

  v_name := left(coalesce(nullif(trim(p_player_name), ''), 'Player'), 32);
  for i in 1..10 loop
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.adventure_world_sessions(room_code, host_id, max_players, status)
      values (
        v_code,
        v_user,
        p_max_players,
        case when p_max_players = 1 then 'playing' else 'waiting' end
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

create or replace function public.adventure_world_join_session(
  p_room_code text,
  p_player_name text,
  p_character_id text
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_session public.adventure_world_sessions;
  v_count integer;
  v_name text;
  v_code text := upper(trim(coalesce(p_room_code, '')));
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not public.adventure_world_valid_character(p_character_id) then raise exception 'Invalid Sognatore'; end if;
  if v_code !~ '^[A-Z0-9]{6}$' then raise exception 'Invalid session code'; end if;

  select * into v_session
  from public.adventure_world_sessions
  where room_code = v_code
    and status = 'waiting'
    and expires_at > now()
  for update;

  if not found then raise exception 'Session not found or already started'; end if;

  if exists (
    select 1 from public.adventure_world_players
    where session_id = v_session.id and user_id = v_user
  ) then
    update public.adventure_world_players
    set last_seen = now()
    where session_id = v_session.id and user_id = v_user;
    return v_session.id;
  end if;

  select count(*) into v_count
  from public.adventure_world_players
  where session_id = v_session.id;
  if v_count >= v_session.max_players then raise exception 'Session is full'; end if;

  v_name := left(coalesce(nullif(trim(p_player_name), ''), 'Player'), 32);
  insert into public.adventure_world_players(session_id, user_id, player_name, character_id)
  values (v_session.id, v_user, v_name, p_character_id);

  return v_session.id;
end
$$;

create or replace function public.adventure_world_set_ready(p_session_id uuid, p_ready boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select status into v_status
  from public.adventure_world_sessions
  where id = p_session_id
  for update;
  if v_status is distinct from 'waiting' then raise exception 'Session lobby is closed'; end if;

  update public.adventure_world_players
  set ready = p_ready, last_seen = now()
  where session_id = p_session_id and user_id = auth.uid();
  if not found then raise exception 'Not a session member'; end if;
  return true;
end
$$;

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

  update public.adventure_world_sessions
  set status = 'playing', updated_at = now(), expires_at = now() + interval '24 hours'
  where id = p_session_id;
  return true;
end
$$;

create or replace function public.adventure_world_ping(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_session public.adventure_world_sessions;
  v_host_seen timestamptz;
  v_next_host uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_session
  from public.adventure_world_sessions
  where id = p_session_id
  for update;
  if not found then raise exception 'Session not found'; end if;

  update public.adventure_world_players
  set last_seen = clock_timestamp()
  where session_id = p_session_id and user_id = v_user;
  if not found then raise exception 'Not a session member'; end if;

  select last_seen into v_host_seen
  from public.adventure_world_players
  where session_id = p_session_id and user_id = v_session.host_id;

  if v_session.host_id <> v_user
    and (v_host_seen is null or v_host_seen < clock_timestamp() - interval '90 seconds') then
    select user_id into v_next_host
    from public.adventure_world_players
    where session_id = p_session_id
      and user_id <> v_session.host_id
      and last_seen > clock_timestamp() - interval '90 seconds'
    order by joined_at, user_id
    limit 1;

    if v_next_host is not null then
      update public.adventure_world_sessions
      set host_id = v_next_host, updated_at = now()
      where id = p_session_id;
    end if;
  end if;

  update public.adventure_world_sessions
  set expires_at = now() + interval '24 hours'
  where id = p_session_id;
  return true;
end
$$;

create or replace function public.adventure_world_resume_session()
returns uuid
language sql
security definer
set search_path = public, pg_temp
as $$
  select p.session_id
  from public.adventure_world_players p
  join public.adventure_world_sessions s on s.id = p.session_id
  where p.user_id = auth.uid()
    and s.status in ('waiting','playing')
    and s.expires_at > now()
  order by p.last_seen desc
  limit 1
$$;

create or replace function public.adventure_world_update_position(
  p_session_id uuid,
  p_x double precision,
  p_y double precision,
  p_z double precision,
  p_yaw double precision
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_last_update timestamptz;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_x is null or p_y is null or p_z is null or p_yaw is null
    or p_x <= '-Infinity'::double precision or p_x >= 'Infinity'::double precision
    or p_y <= '-Infinity'::double precision or p_y >= 'Infinity'::double precision
    or p_z <= '-Infinity'::double precision or p_z >= 'Infinity'::double precision
    or p_yaw <= '-Infinity'::double precision or p_yaw >= 'Infinity'::double precision then
    raise exception 'Invalid position';
  end if;

  select status into v_status
  from public.adventure_world_sessions
  where id = p_session_id
  for share;
  if v_status is distinct from 'playing' then raise exception 'Session is not active'; end if;

  select position_updated_at into v_last_update
  from public.adventure_world_players
  where session_id = p_session_id and user_id = v_user
  for update;
  if not found then raise exception 'Not a session member'; end if;

  if v_last_update is not null
    and v_last_update > clock_timestamp() - interval '120 milliseconds' then
    return false;
  end if;

  update public.adventure_world_players
  set position = jsonb_build_object(
        'x', greatest(-10000, least(10000, p_x)),
        'y', greatest(0, least(1000, p_y)),
        'z', greatest(-10000, least(10000, p_z)),
        'yaw', atan2(sin(p_yaw), cos(p_yaw))
      ),
      position_updated_at = clock_timestamp(),
      last_seen = clock_timestamp()
  where session_id = p_session_id and user_id = v_user;

  return true;
end
$$;


create or replace function public.adventure_world_leave_session(p_session_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_session public.adventure_world_sessions;
  v_next_host uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;

  select * into v_session
  from public.adventure_world_sessions
  where id = p_session_id
  for update;
  if not found then raise exception 'Session not found'; end if;

  delete from public.adventure_world_players
  where session_id = p_session_id and user_id = v_user;
  if not found then raise exception 'Not a session member'; end if;

  if v_session.host_id = v_user then
    select user_id into v_next_host
    from public.adventure_world_players
    where session_id = p_session_id
    order by (last_seen > now() - interval '90 seconds') desc, joined_at, user_id
    limit 1;

    if v_next_host is null then
      update public.adventure_world_sessions
      set status = 'closed', updated_at = now(), expires_at = now()
      where id = p_session_id;
    else
      update public.adventure_world_sessions
      set host_id = v_next_host, updated_at = now()
      where id = p_session_id;
    end if;
  end if;

  return true;
end
$$;

revoke all on function public.adventure_world_valid_character(text) from public, anon;
revoke all on function public.adventure_world_is_member(uuid) from public, anon;
revoke all on function public.adventure_world_create_session(text,text,integer) from public, anon;
revoke all on function public.adventure_world_join_session(text,text,text) from public, anon;
revoke all on function public.adventure_world_set_ready(uuid,boolean) from public, anon;
revoke all on function public.adventure_world_start_session(uuid) from public, anon;
revoke all on function public.adventure_world_ping(uuid) from public, anon;
revoke all on function public.adventure_world_resume_session() from public, anon;
revoke all on function public.adventure_world_update_position(uuid,double precision,double precision,double precision,double precision) from public, anon;
revoke all on function public.adventure_world_leave_session(uuid) from public, anon;

grant execute on function public.adventure_world_valid_character(text) to authenticated;
grant execute on function public.adventure_world_is_member(uuid) to authenticated;
grant execute on function public.adventure_world_create_session(text,text,integer) to authenticated;
grant execute on function public.adventure_world_join_session(text,text,text) to authenticated;
grant execute on function public.adventure_world_set_ready(uuid,boolean) to authenticated;
grant execute on function public.adventure_world_start_session(uuid) to authenticated;
grant execute on function public.adventure_world_ping(uuid) to authenticated;
grant execute on function public.adventure_world_resume_session() to authenticated;
grant execute on function public.adventure_world_update_position(uuid,double precision,double precision,double precision,double precision) to authenticated;
grant execute on function public.adventure_world_leave_session(uuid) to authenticated;

-- Publish only the new world-session tables. Existing City XIV publication and data are untouched.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'adventure_world_sessions'
    ) then
      alter publication supabase_realtime add table public.adventure_world_sessions;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'adventure_world_players'
    ) then
      alter publication supabase_realtime add table public.adventure_world_players;
    end if;
  end if;
end
$$;

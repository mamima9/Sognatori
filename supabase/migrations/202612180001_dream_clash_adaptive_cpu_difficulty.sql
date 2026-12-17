alter table public.dream_clash_rooms
  add column if not exists cpu_difficulty integer not null default 5
  check (cpu_difficulty between 1 and 10);

create or replace function public.dream_clash_set_cpu_difficulty(
  p_room_id uuid,
  p_level integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.dream_clash_rooms%rowtype;
  v_is_member boolean;
  v_team_locked boolean;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if p_level < 1 or p_level > 10 then
    raise exception 'INVALID_DIFFICULTY_LEVEL';
  end if;

  select * into v_room
  from public.dream_clash_rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'ROOM_NOT_FOUND';
  end if;
  if v_room.mode not in ('1vcpu', '2vcpu') then
    raise exception 'CPU_DIFFICULTY_ONLY_FOR_CPU_MODES';
  end if;
  if v_room.status <> 'team_selection' then
    raise exception 'DIFFICULTY_SELECTION_CLOSED';
  end if;

  select exists(
    select 1 from public.dream_clash_players
    where room_id = p_room_id and user_id = auth.uid()
  ) into v_is_member;
  if not v_is_member then
    raise exception 'NOT_A_DREAM_CLASH_MEMBER';
  end if;

  select exists(
    select 1 from public.dream_clash_players
    where room_id = p_room_id
      and coalesce(array_length(selected_sognatori, 1), 0) > 0
  ) into v_team_locked;
  if v_team_locked then
    raise exception 'TEAM_SELECTION_ALREADY_STARTED';
  end if;

  update public.dream_clash_rooms
  set cpu_difficulty = p_level,
      updated_at = now()
  where id = p_room_id;
end;
$$;

revoke all on function public.dream_clash_set_cpu_difficulty(uuid, integer) from public;
grant execute on function public.dream_clash_set_cpu_difficulty(uuid, integer) to authenticated;

-- Shared 2v2 active lineup for the cooperative Trust Trial.
alter table public.adventure_trust_trial_rooms
  add column if not exists active_sognatore_ids text[] not null default '{}';
alter table public.adventure_trust_trial_players
  add column if not exists active_sognatori_confirmed boolean not null default false;

alter table public.adventure_trust_trial_rooms drop constraint if exists adventure_trust_trial_rooms_status_check;
alter table public.adventure_trust_trial_rooms add constraint adventure_trust_trial_rooms_status_check
check (status = any(array['waiting_for_players','team_selection','active_selection','voting','battle_ready','battle','resolving','won','lost','cancelled']::text[]));

create or replace function public.adventure_trust_trial_submit_active_sognatori(
  p_room_id uuid,
  p_sognatore_ids text[]
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_room public.adventure_trust_trial_rooms;
  v_total integer;
  v_confirmed integer;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status <> 'active_selection' then raise exception 'TRUST_TRIAL_NOT_SELECTING_ACTIVE_SOGNATORI'; end if;
  if not (v_user = any(v_room.active_player_ids)) then raise exception 'PLAYER_NOT_SELECTED_FOR_THIS_TRIAL'; end if;
  if p_sognatore_ids is null or cardinality(p_sognatore_ids) <> 2
     or (select count(distinct value) from unnest(p_sognatore_ids) value) <> 2 then
    raise exception 'SELECT_EXACTLY_TWO_UNIQUE_ACTIVE_SOGNATORI';
  end if;
  if exists (
    select 1 from unnest(p_sognatore_ids) value
    where not exists (
      select 1 from public.adventure_trust_trial_players p
      where p.room_id=p_room_id and value=any(p.selected_sognatori)
        and p.user_id=any(v_room.active_player_ids)
    )
  ) then raise exception 'ACTIVE_SOGNATORE_NOT_IN_TEAM'; end if;

  if v_room.active_sognatore_ids is distinct from p_sognatore_ids then
    update public.adventure_trust_trial_rooms set active_sognatore_ids=p_sognatore_ids,updated_at=now()
      where id=p_room_id;
    update public.adventure_trust_trial_players set active_sognatori_confirmed=false,updated_at=now()
      where room_id=p_room_id and user_id=any(v_room.active_player_ids);
  end if;
  update public.adventure_trust_trial_players set active_sognatori_confirmed=true,updated_at=now()
    where room_id=p_room_id and user_id=v_user;

  select count(*) into v_total from public.adventure_trust_trial_players
    where room_id=p_room_id and user_id=any(v_room.active_player_ids);
  select count(*) into v_confirmed from public.adventure_trust_trial_players
    where room_id=p_room_id and user_id=any(v_room.active_player_ids) and active_sognatori_confirmed;

  if v_confirmed=v_total then
    update public.adventure_trust_trial_rooms set status='battle_ready',updated_at=now() where id=p_room_id;
  end if;
  return jsonb_build_object('ok',true,'ready',v_confirmed=v_total,'confirmed_players',v_confirmed,'required_players',v_total,'active_sognatore_ids',to_jsonb(p_sognatore_ids));
end;
$$;

revoke all on function public.adventure_trust_trial_submit_active_sognatori(uuid,text[]) from public,anon;
grant execute on function public.adventure_trust_trial_submit_active_sognatori(uuid,text[]) to authenticated;
notify pgrst,'reload schema';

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
  set status='active_selection',active_sognatore_ids='{}',updated_at=now()
  where id=p_room_id;

  return jsonb_build_object('ok',true,'ready',true,'team_size',4);
end;
$$;


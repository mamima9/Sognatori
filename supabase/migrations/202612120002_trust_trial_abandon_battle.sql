-- Permit the trial creator or adventure host to abandon an active Trust Trial.
-- The cancellation is shared and ends the trial for the whole party.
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
  ) then
    raise exception 'ONLY_TRIAL_CREATOR_OR_SESSION_HOST';
  end if;
  if v_room.status not in (
    'waiting_for_players','team_selection','active_selection','voting',
    'battle_ready','battle','resolving'
  ) then
    raise exception 'TRUST_TRIAL_CANNOT_BE_CANCELLED';
  end if;
  update public.adventure_trust_trial_rooms
  set status='cancelled',updated_at=now()
  where id=p_room_id;
  return true;
end;
$$;
revoke all on function public.adventure_trust_trial_cancel(uuid) from public,anon;
grant execute on function public.adventure_trust_trial_cancel(uuid) to authenticated;
notify pgrst,'reload schema';

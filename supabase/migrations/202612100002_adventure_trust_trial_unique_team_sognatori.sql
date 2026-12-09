-- Hardening for the cooperative Trust Trial party selection.
-- Additive migration: the original lobby migration has already been applied.

create or replace function public.adventure_trust_trial_guard_unique_sognatori()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_active uuid[];
begin
  if new.selected_sognatori is null then
    raise exception 'INVALID_SOGNATORE_SELECTION';
  end if;

  if cardinality(new.selected_sognatori) = 0 then
    return new;
  end if;

  -- Serialize all selections for this room, including simultaneous submissions.
  select active_player_ids into v_active
  from public.adventure_trust_trial_rooms
  where id = new.room_id
  for update;

  if not found then
    raise exception 'TRUST_TRIAL_NOT_FOUND';
  end if;

  if not (new.user_id = any(coalesce(v_active, '{}'::uuid[]))) then
    raise exception 'PLAYER_NOT_SELECTED_FOR_THIS_TRIAL';
  end if;

  if exists (
    select 1
    from public.adventure_trust_trial_players other_player
    where other_player.room_id = new.room_id
      and other_player.user_id <> new.user_id
      and other_player.user_id = any(coalesce(v_active, '{}'::uuid[]))
      and other_player.selected_sognatori && new.selected_sognatori
  ) then
    raise exception 'SOGNATORE_ALREADY_SELECTED_BY_TEAMMATE';
  end if;

  return new;
end;
$$;

drop trigger if exists adventure_trust_trial_unique_sognatori
  on public.adventure_trust_trial_players;

create trigger adventure_trust_trial_unique_sognatori
before insert or update of selected_sognatori
on public.adventure_trust_trial_players
for each row
execute function public.adventure_trust_trial_guard_unique_sognatori();

revoke all on function public.adventure_trust_trial_guard_unique_sognatori() from public, anon, authenticated;

notify pgrst, 'reload schema';

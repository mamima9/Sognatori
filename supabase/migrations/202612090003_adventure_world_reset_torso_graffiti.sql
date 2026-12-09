-- Restarting an adventure clears the player's collected Torso graffiti and its unlock.
-- The operation is account-scoped and can only affect the authenticated player.
create or replace function public.adventure_world_reset_torso_graffiti_progress()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_deleted_graffiti integer := 0;
  v_deleted_unlocks integer := 0;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  delete from public.adventure_player_graffiti
    where user_id = v_user;
  get diagnostics v_deleted_graffiti = row_count;

  delete from public.adventure_player_unlocks
    where user_id = v_user and sognatore_number = 65;
  get diagnostics v_deleted_unlocks = row_count;

  return jsonb_build_object(
    'ok', true,
    'graffiti_cleared', v_deleted_graffiti,
    'torso_unlock_cleared', v_deleted_unlocks > 0,
    'count', 0,
    'total', 13,
    'torso_unlocked', false
  );
end;
$$;

revoke all on function public.adventure_world_reset_torso_graffiti_progress() from public, anon;
grant execute on function public.adventure_world_reset_torso_graffiti_progress() to authenticated;

notify pgrst, 'reload schema';

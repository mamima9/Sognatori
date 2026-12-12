-- Fix the service-role guard for the internal Trust Trial turn resolver.
-- Supabase may expose the JWT role through request.jwt.claims rather than
-- the legacy request.jwt.claim.role setting.
create or replace function public.adventure_trust_trial_claim_resolution_internal(p_room_id uuid)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_room public.adventure_trust_trial_rooms;
  v_state jsonb;
  v_required_ids text[];
  v_needed integer;
  v_have integer;
  v_jwt_role text;
begin
  v_jwt_role := coalesce(
    auth.jwt() ->> 'role',
    current_setting('request.jwt.claim.role', true),
    ''
  );
  if v_jwt_role <> 'service_role' then
    raise exception 'SERVICE_ROLE_REQUIRED';
  end if;

  select * into v_room
  from public.adventure_trust_trial_rooms
  where id = p_room_id
  for update;

  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status <> 'battle' then raise exception 'TRUST_TRIAL_NOT_RESOLVABLE'; end if;
  v_state := v_room.battle_state;

  select array_agg(a.value) into v_required_ids
  from jsonb_array_elements_text(v_state->'active_player_ids') a(value)
  join jsonb_array_elements(v_state->'player_team') s(value)
    on s.value->>'id' = a.value
  where (
    (not coalesce((s.value->>'fainted')::boolean, false)
      and coalesce((s.value->>'hp')::integer, 0) > 0)
    or exists (
      select 1
      from jsonb_array_elements(v_state->'player_team') b(value)
      where not coalesce((b.value->>'fainted')::boolean, false)
        and coalesce((b.value->>'hp')::integer, 0) > 0
        and not exists (
          select 1
          from jsonb_array_elements_text(v_state->'active_player_ids') active(value)
          where active.value = b.value->>'id'
        )
    )
  );

  v_needed := coalesce(cardinality(v_required_ids), 0);
  select count(*) into v_have
  from unnest(coalesce(v_required_ids, '{}'::text[])) active(id)
  where v_state->'actions' ? active.id;

  if v_needed = 0 or v_have < v_needed then
    raise exception 'TRUST_TRIAL_ACTIONS_INCOMPLETE';
  end if;

  update public.adventure_trust_trial_rooms
  set status = 'resolving', updated_at = clock_timestamp()
  where id = p_room_id;

  return jsonb_build_object(
    'ok', true,
    'battle_state', v_state,
    'revision', coalesce((v_state->>'revision')::integer, 1)
  );
end;
$$;

revoke all on function public.adventure_trust_trial_claim_resolution_internal(uuid)
  from public, anon, authenticated;
grant execute on function public.adventure_trust_trial_claim_resolution_internal(uuid)
  to service_role;
notify pgrst, 'reload schema';

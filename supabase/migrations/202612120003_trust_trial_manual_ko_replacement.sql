-- Let a fainted active Sognatore request a manual replacement.
-- A KO slot remains actionable only while a living reserve exists.
create or replace function public.adventure_trust_trial_submit_action(
  p_room_id uuid, p_actor_id text, p_action jsonb
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_room public.adventure_trust_trial_rooms;
  v_state jsonb;
  v_actor jsonb;
  v_owner uuid;
  v_action_type text;
  v_target_id text;
  v_required_ids text[];
  v_required integer := 0;
  v_submitted integer := 0;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status <> 'battle' then raise exception 'TRUST_TRIAL_NOT_ACCEPTING_ACTIONS'; end if;
  if not exists(select 1 from public.adventure_trust_trial_players where room_id=p_room_id and user_id=v_user) then
    raise exception 'NOT_A_TRUST_TRIAL_MEMBER';
  end if;
  if p_actor_id is null or p_actor_id !~ '^[a-z0-9-]{2,80}$'
    or jsonb_typeof(p_action) is distinct from 'object' then
    raise exception 'INVALID_TRUST_TRIAL_ACTION';
  end if;

  v_action_type := p_action->>'type';
  if v_action_type is null or v_action_type not in ('attack','protect','switch') then
    raise exception 'INVALID_TRUST_TRIAL_ACTION_TYPE';
  end if;

  v_state := v_room.battle_state;
  select e.value into v_actor
  from jsonb_array_elements(v_state->'player_team') as e(value)
  where e.value->>'id'=p_actor_id;
  if v_actor is null then raise exception 'ACTOR_NOT_AVAILABLE'; end if;

  select p.user_id into v_owner
  from public.adventure_trust_trial_players p
  where p.room_id=p_room_id and p_actor_id=any(p.selected_sognatori);
  if v_owner is null or v_owner<>v_user then raise exception 'NOT_YOUR_SOGNATORE'; end if;
  if not exists(
    select 1 from jsonb_array_elements_text(v_state->'active_player_ids') a(value)
    where a.value=p_actor_id
  ) then raise exception 'ACTOR_NOT_ACTIVE'; end if;

  if (coalesce((v_actor->>'fainted')::boolean,false) or coalesce((v_actor->>'hp')::integer,0)<=0)
    and v_action_type<>'switch' then
    raise exception 'ACTOR_NOT_AVAILABLE';
  end if;

  if v_action_type='attack' then
    v_target_id:=p_action->>'targetId';
    if not exists(
      select 1 from jsonb_array_elements(v_state->'enemy_team') e(value)
      where e.value->>'id'=v_target_id
        and not coalesce((e.value->>'fainted')::boolean,false)
        and coalesce((e.value->>'hp')::integer,0)>0
    ) then raise exception 'INVALID_TRUST_TRIAL_TARGET'; end if;
  elsif v_action_type='switch' then
    v_target_id:=p_action->>'targetId';
    select p.value into v_actor
    from jsonb_array_elements(v_state->'player_team') p(value)
    where p.value->>'id'=v_target_id;
    if v_actor is null or coalesce((v_actor->>'fainted')::boolean,false)
      or coalesce((v_actor->>'hp')::integer,0)<=0 then
      raise exception 'INVALID_TRUST_TRIAL_SWITCH_TARGET';
    end if;
    if not exists(
      select 1 from public.adventure_trust_trial_players p
      where p.room_id=p_room_id and v_target_id=any(p.selected_sognatori)
    ) then raise exception 'SWITCH_TARGET_NOT_IN_SHARED_TEAM'; end if;
    if exists(
      select 1 from jsonb_array_elements_text(v_state->'active_player_ids') a(value)
      where a.value=v_target_id
    ) then raise exception 'SWITCH_TARGET_ALREADY_ACTIVE'; end if;
  end if;

  v_state:=jsonb_set(v_state,array['actions',p_actor_id],p_action,true);

  -- Include living active fighters and KO slots that still have a living
  -- reserve available. This makes the KO slot's SWITCH mandatory to resolve.
  select array_agg(a.value) into v_required_ids
  from jsonb_array_elements_text(v_state->'active_player_ids') a(value)
  join jsonb_array_elements(v_state->'player_team') s(value)
    on s.value->>'id'=a.value
  where (
    (not coalesce((s.value->>'fainted')::boolean,false) and coalesce((s.value->>'hp')::integer,0)>0)
    or exists(
      select 1 from jsonb_array_elements(v_state->'player_team') b(value)
      where not coalesce((b.value->>'fainted')::boolean,false)
        and coalesce((b.value->>'hp')::integer,0)>0
        and not exists(
          select 1 from jsonb_array_elements_text(v_state->'active_player_ids') active(value)
          where active.value=b.value->>'id'
        )
    )
  );
  v_required:=coalesce(cardinality(v_required_ids),0);
  select count(*) into v_submitted
  from unnest(coalesce(v_required_ids,'{}'::text[])) active(id)
  where v_state->'actions' ? active.id;

  update public.adventure_trust_trial_rooms
  set battle_state=v_state,updated_at=clock_timestamp()
  where id=p_room_id;
  return jsonb_build_object('ok',true,'ready',v_required>0 and v_submitted=v_required,
    'submitted',v_submitted,'required',v_required,
    'revision',coalesce((v_state->>'revision')::integer,1));
end;
$$;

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
begin
  if coalesce(current_setting('request.jwt.claim.role',true),'')<>'service_role' then
    raise exception 'SERVICE_ROLE_REQUIRED';
  end if;
  select * into v_room from public.adventure_trust_trial_rooms where id=p_room_id for update;
  if not found then raise exception 'TRUST_TRIAL_NOT_FOUND'; end if;
  if v_room.status<>'battle' then raise exception 'TRUST_TRIAL_NOT_RESOLVABLE'; end if;
  v_state:=v_room.battle_state;

  select array_agg(a.value) into v_required_ids
  from jsonb_array_elements_text(v_state->'active_player_ids') a(value)
  join jsonb_array_elements(v_state->'player_team') s(value)
    on s.value->>'id'=a.value
  where (
    (not coalesce((s.value->>'fainted')::boolean,false) and coalesce((s.value->>'hp')::integer,0)>0)
    or exists(
      select 1 from jsonb_array_elements(v_state->'player_team') b(value)
      where not coalesce((b.value->>'fainted')::boolean,false)
        and coalesce((b.value->>'hp')::integer,0)>0
        and not exists(
          select 1 from jsonb_array_elements_text(v_state->'active_player_ids') active(value)
          where active.value=b.value->>'id'
        )
    )
  );
  v_needed:=coalesce(cardinality(v_required_ids),0);
  select count(*) into v_have
  from unnest(coalesce(v_required_ids,'{}'::text[])) active(id)
  where v_state->'actions' ? active.id;
  if v_needed=0 or v_have<v_needed then raise exception 'TRUST_TRIAL_ACTIONS_INCOMPLETE'; end if;

  update public.adventure_trust_trial_rooms set status='resolving',updated_at=clock_timestamp()
  where id=p_room_id;
  return jsonb_build_object('ok',true,'battle_state',v_state,
    'revision',coalesce((v_state->>'revision')::integer,1));
end;
$$;

revoke all on function public.adventure_trust_trial_submit_action(uuid,text,jsonb) from public,anon;
grant execute on function public.adventure_trust_trial_submit_action(uuid,text,jsonb) to authenticated;
revoke all on function public.adventure_trust_trial_claim_resolution_internal(uuid) from public,anon,authenticated;
grant execute on function public.adventure_trust_trial_claim_resolution_internal(uuid) to service_role;
notify pgrst,'reload schema';

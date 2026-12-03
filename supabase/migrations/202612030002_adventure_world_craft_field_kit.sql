-- Server-authoritative crafting for the shared Avventura field kit.
-- The old progression RPC deliberately handles resident-quest actions only.
-- This additive RPC preserves unrelated world_state keys and all user/card data.
create or replace function public.adventure_world_craft_field_kit(
  p_session_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_world_state jsonb;
  v_progression jsonb;
  v_materials jsonb;
  v_material text;
  v_count_text text;
  v_count integer := 0;
  v_spent integer := 0;
  v_remaining integer := 3;
  v_kit_text text;
  v_kit_count integer := 0;
  v_revision_text text;
  v_revision integer := 0;
  v_consumed jsonb := '[]'::jsonb;
  v_next_state jsonb;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;

  select status, world_state
    into v_status, v_world_state
    from public.adventure_world_sessions
   where id = p_session_id
   for update;

  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists (
    select 1 from public.adventure_world_players
     where session_id = p_session_id and user_id = v_user
  ) then raise exception 'NOT_A_SESSION_MEMBER'; end if;

  if jsonb_typeof(v_world_state) is distinct from 'object' then
    raise exception 'INVALID_WORLD_STATE';
  end if;
  v_progression := v_world_state->'progression';
  if v_progression is null or v_progression = 'null'::jsonb then
    v_progression := '{}'::jsonb;
  end if;
  if jsonb_typeof(v_progression) is distinct from 'object' then
    raise exception 'INVALID_PROGRESSION_STATE';
  end if;

  v_materials := v_progression->'materials';
  if v_materials is null or v_materials = 'null'::jsonb then
    v_materials := '{}'::jsonb;
  end if;
  if jsonb_typeof(v_materials) is distinct from 'object' then
    raise exception 'INVALID_MATERIAL_COLLECTION';
  end if;

  v_kit_text := v_progression->>'field_kits';
  if v_kit_text is null then
    v_kit_count := 0;
  elsif v_kit_text !~ '^[0-3]$' then
    raise exception 'INVALID_FIELD_KIT_COUNT';
  else
    v_kit_count := v_kit_text::integer;
  end if;
  if v_kit_count >= 3 then raise exception 'FIELD_KIT_CAP_REACHED'; end if;

  -- Match the eleven authored faction materials; unknown legacy keys are untouched.
  foreach v_material in array array[
    'Germogli','Braci','Circuiti','Filamenti','Relitti','Cristalli',
    'Zuccheri','Conchiglie','Pelli','Rune','Sale'
  ]::text[] loop
    v_count_text := v_materials->>v_material;
    if v_count_text is null then
      v_count := 0;
    elsif v_count_text !~ '^[0-9]{1,6}$' then
      raise exception 'INVALID_FIELD_KIT_MATERIAL_COUNT';
    else
      v_count := v_count_text::integer;
    end if;

    v_spent := least(v_count, v_remaining);
    if v_spent > 0 then
      v_materials := jsonb_set(
        v_materials,
        array[v_material],
        to_jsonb(v_count - v_spent),
        true
      );
      v_consumed := v_consumed || jsonb_build_array(
        jsonb_build_object('material', v_material, 'amount', v_spent)
      );
      v_remaining := v_remaining - v_spent;
    end if;
    exit when v_remaining = 0;
  end loop;

  if v_remaining > 0 then raise exception 'INSUFFICIENT_FIELD_KIT_MATERIALS'; end if;

  v_kit_count := v_kit_count + 1;
  v_progression := jsonb_set(v_progression, '{materials}', v_materials, true);
  v_progression := jsonb_set(v_progression, '{field_kits}', to_jsonb(v_kit_count), true);

  v_revision_text := v_world_state->>'revision';
  if v_revision_text is not null then
    if v_revision_text !~ '^[0-9]{1,9}$' then raise exception 'INVALID_WORLD_REVISION'; end if;
    v_revision := v_revision_text::integer;
  end if;

  v_next_state := jsonb_set(v_world_state, '{progression}', v_progression, true);
  v_next_state := jsonb_set(v_next_state, '{revision}', to_jsonb(v_revision + 1), true);

  update public.adventure_world_sessions
     set world_state = v_next_state, updated_at = clock_timestamp()
   where id = p_session_id;

  return jsonb_build_object(
    'ok', true,
    'action', 'craft_field_kit',
    'field_kits', v_kit_count,
    'consumed', v_consumed,
    'progression', v_progression,
    'world_state', v_next_state
  );
end;
$$;

revoke all on function public.adventure_world_craft_field_kit(uuid) from public, anon;
grant execute on function public.adventure_world_craft_field_kit(uuid) to authenticated;

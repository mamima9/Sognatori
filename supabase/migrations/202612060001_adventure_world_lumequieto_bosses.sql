-- Record a Lumequieto boss victory and its shared reward exactly once per session.
-- Idempotent: a repeated request returns the original receipt without awarding again.
-- This extends only adventure_world_sessions.world_state.progression.
create or replace function public.adventure_world_complete_lumequieto_boss(
  p_session_id uuid, p_boss_id text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  v_status text;
  v_world_state jsonb;
  v_progression jsonb;
  v_dungeon jsonb;
  v_bosses jsonb;
  v_rewards jsonb;
  v_reward jsonb;
  v_items jsonb;
  v_item text;
  v_item_text text;
  v_item_count integer;
  v_coins integer:=0;
  v_xp integer:=0;
  v_heal integer:=0;
  v_stage integer:=0;
  v_revision integer:=0;
  v_next_state jsonb;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_boss_id not in ('forest-guardian','archive-sentinel','living-seal') then
    raise exception 'INVALID_LUMEQUIETO_BOSS';
  end if;
  select status,world_state into v_status,v_world_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world_state->>'city_id','lumequieto')<>'lumequieto' then raise exception 'AVVENTURA_CITY_MISMATCH'; end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_dungeon:=coalesce(v_progression->'lumequieto_dungeon','{}'::jsonb);
  if jsonb_typeof(v_dungeon) is distinct from 'object' then raise exception 'INVALID_LUMEQUIETO_DUNGEON_STATE'; end if;
  if coalesce(v_dungeon->>'stage','0') !~ '^[0-3]$' then raise exception 'INVALID_LUMEQUIETO_DUNGEON_STAGE'; end if;
  v_stage:=coalesce((v_dungeon->>'stage')::integer,0);
  if (p_boss_id='forest-guardian' and v_stage<>1)
     or (p_boss_id='archive-sentinel' and v_stage<>2)
     or (p_boss_id='living-seal' and v_stage<>3) then
    raise exception 'LUMEQUIETO_BOSS_STAGE_MISMATCH';
  end if;
  v_bosses:=coalesce(v_dungeon->'bosses','[]'::jsonb);
  v_rewards:=coalesce(v_dungeon->'rewards','[]'::jsonb);
  if jsonb_typeof(v_bosses) is distinct from 'array' or jsonb_typeof(v_rewards) is distinct from 'array' then
    raise exception 'INVALID_LUMEQUIETO_BOSS_REWARDS';
  end if;
  if v_bosses ? p_boss_id then
    select value->'reward' into v_reward from jsonb_array_elements(v_rewards) where value->>'boss_id'=p_boss_id limit 1;
    return jsonb_build_object('ok',true,'already_defeated',true,'boss_id',p_boss_id,'reward',coalesce(v_reward,'{}'::jsonb));
  end if;

  if p_boss_id='forest-guardian' then
    v_coins:=20;v_heal:=4;v_reward:=jsonb_build_object('coins',20,'heal_each',4,'items',jsonb_build_array('Pozione del Bosco'));
  elsif p_boss_id='archive-sentinel' then
    v_coins:=30;v_reward:=jsonb_build_object('coins',30,'items',jsonb_build_array('Frammento delle Rune','Pozione del Bosco'));
  else
    v_coins:=100;v_xp:=100;v_reward:=jsonb_build_object('coins',100,'xp',100,'items',jsonb_build_array('Reliquia di Lumequieto'));
  end if;

  v_items:=coalesce(v_progression->'lumequieto_items','{}'::jsonb);
  if jsonb_typeof(v_items) is distinct from 'object' then raise exception 'INVALID_LUMEQUIETO_ITEM_INVENTORY'; end if;
  for v_item in select jsonb_array_elements_text(v_reward->'items') loop
    v_item_text:=v_items->>v_item;
    if v_item_text is null then v_item_count:=0;
    elsif v_item_text !~ '^[0-9]{1,6}$' then raise exception 'INVALID_LUMEQUIETO_ITEM_COUNT';
    else v_item_count:=v_item_text::integer; end if;
    if v_item_count>=999999 then raise exception 'LUMEQUIETO_ITEM_CAP_REACHED'; end if;
    v_items:=jsonb_set(v_items,array[v_item],to_jsonb(v_item_count+1),true);
  end loop;
  v_coins:=v_coins+coalesce(nullif(v_progression->>'lumequieto_coins','')::integer,0);
  v_xp:=v_xp+coalesce(nullif(v_progression->>'lumequieto_xp','')::integer,0);
  v_bosses:=v_bosses||jsonb_build_array(p_boss_id);
  v_rewards:=v_rewards||jsonb_build_array(jsonb_build_object('boss_id',p_boss_id,'reward',v_reward,'claimed_at',clock_timestamp()));
  v_dungeon:=jsonb_set(v_dungeon,'{bosses}',v_bosses,true);
  v_dungeon:=jsonb_set(v_dungeon,'{rewards}',v_rewards,true);
  v_dungeon:=jsonb_set(v_dungeon,'{updated_at}',to_jsonb(clock_timestamp()),true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_dungeon}',v_dungeon,true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_items}',v_items,true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_coins}',to_jsonb(v_coins),true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_xp}',to_jsonb(v_xp),true);
  if v_heal>0 then
    v_progression:=jsonb_set(v_progression,'{lumequieto_party_heal}',to_jsonb(coalesce(nullif(v_progression->>'lumequieto_party_heal','')::integer,0)+v_heal),true);
  end if;
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'already_defeated',false,'boss_id',p_boss_id,'reward',v_reward,'progression',v_progression,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_complete_lumequieto_boss(uuid,text) from public,anon;
grant execute on function public.adventure_world_complete_lumequieto_boss(uuid,text) to authenticated;


-- Enforce the authored forest/archive gates on the server, not only in the 3D client.
-- Additive replacement of the existing RPC; no player/card/inventory rows are changed.
create or replace function public.adventure_world_advance_lumequieto_stage(
  p_session_id uuid, p_expected_stage integer, p_next_stage integer
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid(); v_status text; v_world_state jsonb;
  v_progression jsonb; v_dungeon jsonb; v_stage integer:=0;
  v_revision integer:=0; v_next_state jsonb;
  v_explored jsonb; v_clues jsonb; v_bosses jsonb; v_required_clue text;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_expected_stage is null or p_next_stage is null
     or p_expected_stage not between 0 and 2 or p_next_stage<>p_expected_stage+1 then
    raise exception 'INVALID_LUMEQUIETO_STAGE_TRANSITION';
  end if;
  select status,world_state into v_status,v_world_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world_state->>'city_id','lumequieto')<>'lumequieto' then raise exception 'AVVENTURA_CITY_MISMATCH'; end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_dungeon:=coalesce(v_progression->'lumequieto_dungeon','{}'::jsonb);
  if jsonb_typeof(v_dungeon) is distinct from 'object' or coalesce(v_dungeon->>'stage','0') !~ '^[0-3]$' then
    raise exception 'INVALID_LUMEQUIETO_DUNGEON_STATE';
  end if;
  v_stage:=coalesce((v_dungeon->>'stage')::integer,0);
  if v_stage<>p_expected_stage then raise exception 'LUMEQUIETO_STAGE_CONFLICT'; end if;

  v_explored:=coalesce(v_dungeon->'explored','[]'::jsonb);
  v_clues:=coalesce(v_dungeon->'clues','[]'::jsonb);
  if jsonb_typeof(v_explored) is distinct from 'array' then raise exception 'INVALID_LUMEQUIETO_EXPLORATION_STATE'; end if;
  if jsonb_typeof(v_clues) is distinct from 'array' then raise exception 'INVALID_LUMEQUIETO_CLUE_STATE'; end if;
  v_bosses:=coalesce(v_dungeon->'bosses','[]'::jsonb);
  if jsonb_typeof(v_bosses) is distinct from 'array' then raise exception 'INVALID_LUMEQUIETO_BOSS_STATE'; end if;

  if p_expected_stage=0 then
    if jsonb_array_length(v_explored)=0
       or not (v_clues ? 'lanternKeeper')
       or not (v_clues ? 'townGuide') then
      raise exception 'LUMEQUIETO_PLAZA_REQUIREMENTS_NOT_MET';
    end if;
  elsif p_expected_stage=1 then
    v_required_clue:='cartographer';
    -- Exploration is cumulative; require a forest-specific marker, not a plaza visit.
    if not (v_explored ? 'Bosco' or v_explored ? 'Radura dei Sussurri')
       or not (v_clues ? v_required_clue)
       or not (v_bosses ? 'forest-guardian') then
      raise exception 'LUMEQUIETO_FOREST_REQUIREMENTS_NOT_MET';
    end if;
  elsif p_expected_stage=2 then
    v_required_clue:='archivist';
    -- Do not let an earlier plaza/forest visit satisfy the archive chapter.
    if not (v_explored ? 'Archivio' or v_explored ? 'Sala delle Rune')
       or not (v_clues ? v_required_clue)
       or not (v_bosses ? 'archive-sentinel') then
      raise exception 'LUMEQUIETO_ARCHIVE_REQUIREMENTS_NOT_MET';
    end if;
  end if;

  v_dungeon:=jsonb_set(v_dungeon,'{stage}',to_jsonb(p_next_stage),true);
  v_dungeon:=jsonb_set(v_dungeon,'{updated_at}',to_jsonb(clock_timestamp()),true);
  v_progression:=jsonb_set(v_progression,'{lumequieto_dungeon}',v_dungeon,true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'stage',p_next_stage,'dungeon',v_dungeon,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_advance_lumequieto_stage(uuid,integer,integer) from public,anon;
grant execute on function public.adventure_world_advance_lumequieto_stage(uuid,integer,integer) to authenticated;

notify pgrst, 'reload schema';

-- Shared, idempotent rewards for the thirteen city dungeon wardens.
create or replace function public.adventure_world_complete_city_dungeon_boss(
  p_session_id uuid, p_city_id text, p_boss_id text
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  v_status text;
  v_world_state jsonb;
  v_progression jsonb;
  v_bosses jsonb;
  v_rewards jsonb;
  v_expected text;
  v_coins integer;
  v_xp integer;
  v_item text;
  v_items jsonb;
  v_count integer:=0;
  v_revision integer:=0;
  v_next_state jsonb;
  v_reward jsonb;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  v_expected:=case p_city_id
    when 'demone' then 'braciombra-warden'
    when 'robot' then 'ferrovia-warden'
    when 'natura' then 'verdelume-warden'
    when 'nuvola' then 'altacielo-warden'
    when 'umano' then 'crocevia-warden'
    when 'luce' then 'auroria-warden'
    when 'dolce' then 'zuccheria-warden'
    when 'marino' then 'marequieto-warden'
    when 'orso' then 'zannaforte-warden'
    when 'mago' then 'arcania-warden'
    when 'salato' then 'salmastra-warden'
    when 'arabnite' then 'arabnite-warden'
    when 'amargenta' then 'amargenta-warden'
    else null end;
  if v_expected is null or p_boss_id is distinct from v_expected then raise exception 'INVALID_CITY_DUNGEON_BOSS'; end if;
  select status,world_state into v_status,v_world_state
    from public.adventure_world_sessions where id=p_session_id for update;
  if not found then raise exception 'SESSION_NOT_FOUND'; end if;
  if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
  if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then
    raise exception 'NOT_A_SESSION_MEMBER';
  end if;
  if coalesce(v_world_state->>'city_id','lumequieto') is distinct from p_city_id then raise exception 'AVVENTURA_CITY_MISMATCH'; end if;
  v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
  if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
  v_bosses:=coalesce(v_progression->'city_dungeon_bosses','{}'::jsonb);
  v_rewards:=coalesce(v_progression->'city_dungeon_rewards','{}'::jsonb);
  if jsonb_typeof(v_bosses) is distinct from 'object' or jsonb_typeof(v_rewards) is distinct from 'object' then raise exception 'INVALID_CITY_DUNGEON_STATE'; end if;
  if v_bosses ? p_city_id then
    return jsonb_build_object('ok',true,'already_defeated',true,'city_id',p_city_id,'boss_id',p_boss_id,'reward',coalesce(v_rewards->p_city_id->'reward','{}'::jsonb));
  end if;
  v_coins:=case p_city_id when 'arabnite' then 50 when 'amargenta' then 50 when 'nuvola' then 45 when 'luce' then 45 when 'marino' then 45 when 'mago' then 45 else 35 end;
  v_xp:=case p_city_id when 'arabnite' then 45 when 'amargenta' then 45 when 'nuvola' then 40 when 'luce' then 40 when 'marino' then 40 when 'mago' then 40 else 30 end;
  v_item:=case p_city_id
    when 'demone' then 'Nucleo Incandescente' when 'robot' then 'Circuito Mnemonico'
    when 'natura' then 'Seme Ancestrale' when 'nuvola' then 'Piuma di Corrente'
    when 'umano' then 'Bussola delle Scelte' when 'luce' then 'Scheggia dell'Alba'
    when 'dolce' then 'Cristallo di Nettare' when 'marino' then 'Perla di Marea'
    when 'orso' then 'Frammento d''Artiglio' when 'mago' then 'Runa d''Etere'
    when 'salato' then 'Lacrima di Sale' when 'arabnite' then 'Sigillo del Bazar'
    when 'amargenta' then 'Chicco d''Oro' end;
  v_reward:=jsonb_build_object('coins',v_coins,'xp',v_xp,'items',jsonb_build_array(v_item));
  v_items:=coalesce(v_progression->'adventure_items','{}'::jsonb);
  if jsonb_typeof(v_items) is distinct from 'object' then raise exception 'INVALID_ADVENTURE_ITEM_INVENTORY'; end if;
  if coalesce(v_items->>v_item,'')='' then v_count:=0;
  elsif v_items->>v_item !~ '^[0-9]{1,6}$' then raise exception 'INVALID_ADVENTURE_ITEM_COUNT';
  else v_count:=(v_items->>v_item)::integer; end if;
  if v_count>=999999 then raise exception 'ADVENTURE_ITEM_CAP_REACHED'; end if;
  v_items:=jsonb_set(v_items,array[v_item],to_jsonb(v_count+1),true);
  v_bosses:=jsonb_set(v_bosses,array[p_city_id],to_jsonb(p_boss_id),true);
  v_rewards:=jsonb_set(v_rewards,array[p_city_id],jsonb_build_object('boss_id',p_boss_id,'reward',v_reward,'claimed_at',clock_timestamp()),true);
  v_progression:=jsonb_set(v_progression,'{city_dungeon_bosses}',v_bosses,true);
  v_progression:=jsonb_set(v_progression,'{city_dungeon_rewards}',v_rewards,true);
  v_progression:=jsonb_set(v_progression,'{adventure_items}',v_items,true);
  v_progression:=jsonb_set(v_progression,'{adventure_coins}',to_jsonb(coalesce(nullif(v_progression->>'adventure_coins','')::integer,0)+v_coins),true);
  v_progression:=jsonb_set(v_progression,'{adventure_xp}',to_jsonb(coalesce(nullif(v_progression->>'adventure_xp','')::integer,0)+v_xp),true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'already_defeated',false,'city_id',p_city_id,'boss_id',p_boss_id,'reward',v_reward,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_complete_city_dungeon_boss(uuid,text,text) from public,anon;
grant execute on function public.adventure_world_complete_city_dungeon_boss(uuid,text,text) to authenticated;
notify pgrst, 'reload schema';

-- City XIV release-gate checks (read-only).
-- Run only after migrations 202611270001 and 202611280001-008 have been applied.
-- This script does not create test rooms, alter data, or simulate multiplayer.
do $cityxiv_release_checks$
declare
  v_sig text;
  v_proc regprocedure;
  v_rpc text[] := array[
    'public.cityxiv_create_room(text,text,integer)',
    'public.cityxiv_join_room(text,text,text)',
    'public.cityxiv_set_ready(uuid,boolean)',
    'public.cityxiv_start_room(uuid)',
    'public.cityxiv_update_position(uuid,double precision,double precision)',
    'public.cityxiv_ping(uuid)',
    'public.cityxiv_resume_room()',
    'public.cityxiv_action(uuid,text,text)',
    'public.cityxiv_enemy_turn(uuid)',
    'public.cityxiv_advance(uuid)',
    'public.cityxiv_boss_prep_action(uuid,text)',
    'public.cityxiv_boss_prep_ready(uuid,boolean)',
    'public.cityxiv_boss_start(uuid)',
    'public.cityxiv_leave_room(uuid)',
    'public.cityxiv_recruit_offer(uuid,text)',
    'public.cityxiv_recruit_vote(uuid,boolean)'
  ];
  v_table text;
  v_priv text;
begin
  if to_regclass('public.cityxiv_rooms') is null
     or to_regclass('public.cityxiv_room_players') is null then
    raise exception 'City XIV tables missing';
  end if;

  if not (select relrowsecurity from pg_class where oid='public.cityxiv_rooms'::regclass)
     or not (select relrowsecurity from pg_class where oid='public.cityxiv_room_players'::regclass) then
    raise exception 'RLS is not enabled on both City XIV tables';
  end if;

  if not exists(select 1 from pg_policies
    where schemaname='public' and tablename='cityxiv_rooms'
      and policyname='cityxiv_rooms_member_read' and cmd='SELECT'
      and roles @> ARRAY['authenticated']::name[]
      and not roles @> ARRAY['anon']::name[]
      and qual ilike '%cityxiv_is_member%') then
    raise exception 'Room member-read policy missing or unexpected';
  end if;
  if not exists(select 1 from pg_policies
    where schemaname='public' and tablename='cityxiv_room_players'
      and policyname='cityxiv_players_member_read' and cmd='SELECT'
      and qual ilike '%cityxiv_is_member%') then
    raise exception 'Player member-read policy missing or unexpected';
  end if;

  -- Fail closed if any additional permissive policy has been added to these dedicated tables.
  if (select count(*) from pg_policies
      where schemaname='public' and tablename in ('cityxiv_rooms','cityxiv_room_players')) <> 2 then
    raise exception 'Unexpected additional policy on City XIV tables; review before release';
  end if;
  if not exists(select 1 from pg_policies
    where schemaname='public' and tablename='cityxiv_rooms'
      and policyname='cityxiv_rooms_member_read'
      and roles=ARRAY['authenticated']::name[] and cmd='SELECT'
      and with_check is null and qual ilike '%cityxiv_is_member%')
     or not exists(select 1 from pg_policies
    where schemaname='public' and tablename='cityxiv_room_players'
      and policyname='cityxiv_players_member_read'
      and roles=ARRAY['authenticated']::name[] and cmd='SELECT'
      and with_check is null and qual ilike '%cityxiv_is_member%') then
    raise exception 'City XIV policies must be authenticated-only member SELECT policies';
  end if;

  foreach v_table in array array['public.cityxiv_rooms','public.cityxiv_room_players'] loop
    if has_table_privilege('anon',v_table,'SELECT') then
      raise exception 'Anonymous SELECT unexpectedly granted on %',v_table;
    end if;
    if not has_table_privilege('authenticated',v_table,'SELECT') then
      raise exception 'Authenticated SELECT missing on %',v_table;
    end if;
    foreach v_priv in array array['INSERT','UPDATE','DELETE'] loop
      if has_table_privilege('authenticated',v_table,v_priv)
         or has_table_privilege('anon',v_table,v_priv) then
        raise exception 'Direct client write privilege unexpectedly granted: % on %',v_priv,v_table;
      end if;
    end loop;
  end loop;

  if not exists(select 1 from pg_attribute
    where attrelid='public.cityxiv_room_players'::regclass
      and attname='position_updated_at' and not attisdropped) then
    raise exception 'Server position throttle column missing';
  end if;

  if not exists(select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='cityxiv_rooms')
     or not exists(select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public' and tablename='cityxiv_room_players') then
    raise exception 'City XIV tables are not both in supabase_realtime publication';
  end if;

  foreach v_sig in array v_rpc loop
    v_proc:=to_regprocedure(v_sig);
    if v_proc is null then
      raise exception 'Required RPC missing: %',v_sig;
    end if;
    if not has_function_privilege('authenticated',v_proc,'EXECUTE') then
      raise exception 'Authenticated EXECUTE missing: %',v_sig;
    end if;
    if has_function_privilege('anon',v_proc,'EXECUTE') then
      raise exception 'Anonymous EXECUTE unexpectedly granted: %',v_sig;
    end if;
    if not (select prosecdef from pg_proc where oid=v_proc) then
      raise exception 'Required RPC is not SECURITY DEFINER: %',v_sig;
    end if;
    if not (select exists (select 1 from unnest(proconfig) as settings(setting) where regexp_replace(setting, '[[:space:]]', '', 'g')='search_path=public,pg_temp') from pg_proc where oid=v_proc) then
      raise exception 'Required RPC search_path is not pinned: %',v_sig;
    end if;
  end loop;

  if to_regprocedure('public.cityxiv_character_stats(text)') is null
     or not has_function_privilege('authenticated','public.cityxiv_character_stats(text)','EXECUTE') then
    raise exception 'Character stats helper missing or inaccessible';
  end if;
  if to_regprocedure('public.cityxiv_is_member(uuid)') is null
     or not has_function_privilege('authenticated','public.cityxiv_is_member(uuid)','EXECUTE') then
    raise exception 'Member helper missing or inaccessible';
  end if;
  if not (select prosecdef and exists (select 1 from unnest(proconfig) as settings(setting) where regexp_replace(setting, '[[:space:]]', '', 'g')='search_path=public,pg_temp')
    from pg_proc where oid=to_regprocedure('public.cityxiv_is_member(uuid)')) then
    raise exception 'Membership helper must be SECURITY DEFINER with pinned search_path';
  end if;
  if has_function_privilege('anon','public.cityxiv_character_stats(text)','EXECUTE')
     or has_function_privilege('anon','public.cityxiv_is_member(uuid)','EXECUTE') then
    raise exception 'Anonymous execution unexpectedly granted on a City XIV helper';
  end if;

  raise notice 'City XIV catalog/ACL release checks PASSED. This does not test gameplay, lock contention, or multi-client behavior.';
end
$cityxiv_release_checks$;

-- Permanent, per-player discovery of the thirteen hidden Torso graffiti.
-- Do not reference the temporary session with a cascading FK: discoveries survive session deletion.
create table if not exists public.adventure_player_graffiti (
  user_id uuid not null references auth.users(id) on delete cascade,
  district_id text not null check (district_id in (
    'demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato','arabnite','amargenta'
  )),
  source_session_id uuid not null,
  collected_at timestamptz not null default clock_timestamp(),
  primary key (user_id, district_id)
);
create table if not exists public.adventure_player_unlocks (
  user_id uuid not null references auth.users(id) on delete cascade,
  sognatore_number integer not null check (sognatore_number = 65),
  unlocked_at timestamptz not null default clock_timestamp(),
  source text not null default 'torso-13-graffiti' check (source = 'torso-13-graffiti'),
  primary key (user_id, sognatore_number)
);
alter table public.adventure_player_graffiti enable row level security;
alter table public.adventure_player_unlocks enable row level security;
revoke all on public.adventure_player_graffiti from public, anon, authenticated;
revoke all on public.adventure_player_unlocks from public, anon, authenticated;
drop policy if exists adventure_player_graffiti_read_own on public.adventure_player_graffiti;
create policy adventure_player_graffiti_read_own on public.adventure_player_graffiti for select to authenticated using (user_id = auth.uid());
drop policy if exists adventure_player_unlocks_read_own on public.adventure_player_unlocks;
create policy adventure_player_unlocks_read_own on public.adventure_player_unlocks for select to authenticated using (user_id = auth.uid());
grant select on public.adventure_player_graffiti, public.adventure_player_unlocks to authenticated;

do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='adventure_player_graffiti') then
  alter publication supabase_realtime add table public.adventure_player_graffiti;
 end if;
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='adventure_player_unlocks') then
  alter publication supabase_realtime add table public.adventure_player_unlocks;
 end if;
end $$;

create or replace function public.adventure_world_get_torso_graffiti_progress()
returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare v_user uuid:=auth.uid(); v_found text[]; v_unlocked boolean;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 select coalesce(array_agg(district_id order by district_id),array[]::text[]) into v_found from public.adventure_player_graffiti where user_id=v_user;
 select exists(select 1 from public.adventure_player_unlocks where user_id=v_user and sognatore_number=65) into v_unlocked;
 return jsonb_build_object('districts_found',v_found,'count',cardinality(v_found),'total',13,'torso_unlocked',v_unlocked);
end;
$$;

create or replace function public.adventure_world_collect_torso_graffiti(p_session_id uuid,p_district_id text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare v_user uuid:=auth.uid(); v_status text; v_world_state jsonb; v_inserted integer:=0; v_found text[]; v_count integer:=0; v_unlocked boolean:=false;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_district_id is null or p_district_id not in ('demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato','arabnite','amargenta') then raise exception 'INVALID_TORSO_GRAFFITI_DISTRICT'; end if;
 select status,world_state into v_status,v_world_state from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND'; end if;
 if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user) then raise exception 'NOT_A_SESSION_MEMBER'; end if;
 if coalesce(v_world_state->>'city_id','') is distinct from p_district_id then raise exception 'AVVENTURA_DISTRICT_MISMATCH'; end if;
 insert into public.adventure_player_graffiti(user_id,district_id,source_session_id) values(v_user,p_district_id,p_session_id) on conflict(user_id,district_id) do nothing;
 get diagnostics v_inserted=row_count;
 select coalesce(array_agg(district_id order by district_id),array[]::text[]) into v_found from public.adventure_player_graffiti where user_id=v_user;
 v_count:=cardinality(v_found);
 if v_count=13 then insert into public.adventure_player_unlocks(user_id,sognatore_number) values(v_user,65) on conflict(user_id,sognatore_number) do nothing; end if;
 select exists(select 1 from public.adventure_player_unlocks where user_id=v_user and sognatore_number=65) into v_unlocked;
 return jsonb_build_object('ok',true,'collected_now',v_inserted=1,'already_collected',v_inserted=0,'district_id',p_district_id,'districts_found',v_found,'count',v_count,'total',13,'torso_unlocked',v_unlocked);
end;
$$;
revoke all on function public.adventure_world_get_torso_graffiti_progress() from public,anon;
grant execute on function public.adventure_world_get_torso_graffiti_progress() to authenticated;
revoke all on function public.adventure_world_collect_torso_graffiti(uuid,text) from public,anon;
grant execute on function public.adventure_world_collect_torso_graffiti(uuid,text) to authenticated;

-- The faction trial is shared by every member of the active session.
-- Record the victory in the authoritative world_state so every connected client
-- sees the trust increase and the next portal unlock in realtime.
create or replace function public.adventure_world_record_leader_defeat(
 p_session_id uuid,
 p_leader_id text
) returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare
 v_user uuid:=auth.uid();
 v_status text;
 v_world_state jsonb;
 v_progression jsonb;
 v_leaders jsonb;
 v_revision integer:=0;
 v_next_state jsonb;
 v_already boolean:=false;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_leader_id is null or p_leader_id not in (
  'demone','robot','natura','nuvola','umano','luce','dolce','marino','orso','mago','salato'
 ) then raise exception 'INVALID_FACTION_LEADER';
 end if;
 select status,world_state into v_status,v_world_state
 from public.adventure_world_sessions where id=p_session_id for update;
 if not found then raise exception 'SESSION_NOT_FOUND'; end if;
 if v_status is distinct from 'playing' then raise exception 'SESSION_NOT_ACTIVE'; end if;
 if not exists(select 1 from public.adventure_world_players where session_id=p_session_id and user_id=v_user)
 then raise exception 'NOT_A_SESSION_MEMBER'; end if;

 v_progression:=coalesce(v_world_state->'progression','{}'::jsonb);
 if jsonb_typeof(v_progression) is distinct from 'object' then raise exception 'INVALID_PROGRESSION_STATE'; end if;
 v_leaders:=coalesce(v_progression->'defeated_faction_leaders','[]'::jsonb);
 if jsonb_typeof(v_leaders) is distinct from 'array' then raise exception 'INVALID_FACTION_TRUST_STATE'; end if;
 v_already:=v_leaders ? p_leader_id;
 if not v_already then
  v_leaders:=v_leaders||jsonb_build_array(p_leader_id);
  v_progression:=jsonb_set(v_progression,'{defeated_faction_leaders}',v_leaders,true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(coalesce(v_world_state,'{}'::jsonb),'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
 else
  v_next_state:=v_world_state;
 end if;
 return jsonb_build_object(
  'ok',true,'already_defeated',v_already,'leader_id',p_leader_id,
  'defeated_faction_leaders',v_leaders,'trust_count',jsonb_array_length(v_leaders),
  'world_state',v_next_state
 );
end;
$$;
revoke all on function public.adventure_world_record_leader_defeat(uuid,text) from public,anon;
grant execute on function public.adventure_world_record_leader_defeat(uuid,text) to authenticated;

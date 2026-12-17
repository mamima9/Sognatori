-- Independent Dream Clash matchmaking and authoritative battle state.
-- Does not touch the Adventure Trust Trial tables or functions.

create table if not exists public.dream_clash_rooms (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('1vcpu','2vcpu','2v1','2v2')),
  room_code text unique,
  status text not null default 'waiting' check (status in ('waiting','team_selection','active_selection','battle_ready','battle','resolving','won','lost','cancelled')),
  created_by uuid not null references auth.users(id),
  battle_state jsonb not null default '{}'::jsonb,
  turn_number integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists dream_clash_waiting_idx on public.dream_clash_rooms(mode,created_at) where status='waiting';

create table if not exists public.dream_clash_players (
  room_id uuid not null references public.dream_clash_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  side text not null check (side in ('alpha','beta')),
  selected_sognatori text[] not null default '{}',
  active_sognatore_ids text[] not null default '{}',
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(room_id,user_id)
);
create index if not exists dream_clash_players_user_idx on public.dream_clash_players(user_id,joined_at desc);

create or replace function public.dream_clash_is_member(p_room_id uuid)
returns boolean language sql stable security definer set search_path=public,pg_temp as $$
  select exists(select 1 from public.dream_clash_players p where p.room_id=p_room_id and p.user_id=auth.uid());
$$;

alter table public.dream_clash_rooms enable row level security;
alter table public.dream_clash_players enable row level security;
drop policy if exists dream_clash_rooms_member_read on public.dream_clash_rooms;
create policy dream_clash_rooms_member_read on public.dream_clash_rooms for select to authenticated using(public.dream_clash_is_member(id));
drop policy if exists dream_clash_players_member_read on public.dream_clash_players;
create policy dream_clash_players_member_read on public.dream_clash_players for select to authenticated using(public.dream_clash_is_member(room_id));
revoke all on public.dream_clash_rooms,public.dream_clash_players from anon,authenticated;
grant select on public.dream_clash_rooms,public.dream_clash_players to authenticated;
revoke all on function public.dream_clash_is_member(uuid) from public,anon;
grant execute on function public.dream_clash_is_member(uuid) to authenticated;

create or replace function public.dream_clash_create_room(p_mode text,p_room_code text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms; v_code text:=nullif(upper(trim(coalesce(p_room_code,''))),'');
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_mode not in ('1vcpu','2vcpu','2v1','2v2') then raise exception 'INVALID_DREAM_CLASH_MODE'; end if;
 if v_code is not null and (length(v_code)<>6 or v_code !~ '^[A-HJ-NP-Z2-9]{6}$') then raise exception 'INVALID_ROOM_CODE'; end if;
 insert into public.dream_clash_rooms(mode,room_code,created_by) values(p_mode,v_code,v_user) returning * into v_room;
 insert into public.dream_clash_players(room_id,user_id,side) values(v_room.id,v_user,'alpha');
 if p_mode='1vcpu' then update public.dream_clash_rooms set status='team_selection',updated_at=now() where id=v_room.id; v_room.status:='team_selection'; end if;
 return jsonb_build_object('ok',true,'room_id',v_room.id,'room_code',v_room.room_code,'side','alpha','status',v_room.status);
end; $$;

create or replace function public.dream_clash_join_room(p_room_code text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms; v_count integer; v_alpha_count integer; v_beta_count integer; v_side text; v_max integer;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_room from public.dream_clash_rooms where room_code=upper(trim(p_room_code)) for update;
 if not found then raise exception 'ROOM_NOT_FOUND'; end if;
 if exists(select 1 from public.dream_clash_players where room_id=v_room.id and user_id=v_user) then
   return jsonb_build_object('ok',true,'room_id',v_room.id,'side',(select side from public.dream_clash_players where room_id=v_room.id and user_id=v_user),'resumed',true);
 end if;
 if v_room.status<>'waiting' then raise exception 'ROOM_NOT_FOUND_OR_STARTED'; end if;
 select count(*),count(*) filter(where side='alpha'),count(*) filter(where side='beta') into v_count,v_alpha_count,v_beta_count from public.dream_clash_players where room_id=v_room.id;
 v_max:=case v_room.mode when '2vcpu' then 2 when '2v1' then 3 else 4 end;
 if v_count>=v_max then raise exception 'ROOM_FULL'; end if;
 v_side:=case when v_room.mode='2vcpu' then 'alpha' when v_alpha_count<2 then 'alpha' else 'beta' end;
 insert into public.dream_clash_players(room_id,user_id,side) values(v_room.id,v_user,v_side);
 if v_count+1=v_max then update public.dream_clash_rooms set status='team_selection',updated_at=now() where id=v_room.id; end if;
 return jsonb_build_object('ok',true,'room_id',v_room.id,'side',v_side,'resumed',false);
end; $$;

create or replace function public.dream_clash_find_public_match(p_mode text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms; v_count integer; v_alpha_count integer; v_beta_count integer; v_side text; v_max integer;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 if p_mode not in ('2vcpu','2v1','2v2') then raise exception 'INVALID_DREAM_CLASH_MODE'; end if;
 select r.* into v_room from public.dream_clash_rooms r
 where r.mode=p_mode and r.status='waiting' and r.created_by<>v_user
 and not exists(select 1 from public.dream_clash_players p where p.room_id=r.id and p.user_id=v_user)
 order by r.created_at limit 1 for update skip locked;
 if not found then
   insert into public.dream_clash_rooms(mode,created_by) values(p_mode,v_user) returning * into v_room;
   insert into public.dream_clash_players(room_id,user_id,side) values(v_room.id,v_user,'alpha');
   return jsonb_build_object('ok',true,'room_id',v_room.id,'side','alpha','created',true,'status','waiting');
 end if;
 select count(*),count(*) filter(where side='alpha'),count(*) filter(where side='beta') into v_count,v_alpha_count,v_beta_count from public.dream_clash_players where room_id=v_room.id;
 v_max:=case p_mode when '2vcpu' then 2 when '2v1' then 3 else 4 end;
 if v_count>=v_max then raise exception 'ROOM_FULL'; end if;
 v_side:=case when p_mode='2vcpu' then 'alpha' when v_alpha_count<2 then 'alpha' else 'beta' end;
 insert into public.dream_clash_players(room_id,user_id,side) values(v_room.id,v_user,v_side);
 if v_count+1=v_max then update public.dream_clash_rooms set status='team_selection',updated_at=now() where id=v_room.id; end if;
 return jsonb_build_object('ok',true,'room_id',v_room.id,'side',v_side,'created',false,'status',case when v_count+1=v_max then 'team_selection' else 'waiting' end);
end; $$;

create or replace function public.dream_clash_submit_team(p_room_id uuid,p_sognatore_ids text[])
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms; v_side text; v_side_players integer; v_required integer; v_submitted integer; v_total integer; v_cpu boolean;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_room from public.dream_clash_rooms where id=p_room_id for update;
 if not found then raise exception 'ROOM_NOT_FOUND'; end if;
 if v_room.status<>'team_selection' then raise exception 'TEAM_SELECTION_CLOSED'; end if;
 select side into v_side from public.dream_clash_players where room_id=p_room_id and user_id=v_user;
 if v_side is null then raise exception 'NOT_A_ROOM_MEMBER'; end if;
 select count(*) into v_side_players from public.dream_clash_players where room_id=p_room_id and side=v_side;
 v_required:=case when v_side_players=1 then 4 else 2 end;
 if p_sognatore_ids is null or cardinality(p_sognatore_ids)<>v_required then raise exception 'INVALID_SOGNATORE_COUNT'; end if;
 if cardinality(p_sognatore_ids)<>(select count(distinct x) from unnest(p_sognatore_ids) x) then raise exception 'DUPLICATE_SOGNATORE'; end if;
 if exists(select 1 from unnest(p_sognatore_ids) x where x !~ '^[a-z0-9-]{2,80}$') then raise exception 'INVALID_SOGNATORE_ID'; end if;
 if exists(select 1 from public.dream_clash_players p where p.room_id=p_room_id and p.user_id<>v_user and p.side=v_side and p.selected_sognatori && p_sognatore_ids) then raise exception 'SOGNATORE_ALREADY_SELECTED_BY_TEAMMATE'; end if;
 update public.dream_clash_players set selected_sognatori=p_sognatore_ids,updated_at=now() where room_id=p_room_id and user_id=v_user;
 select count(*) into v_submitted from public.dream_clash_players where room_id=p_room_id and cardinality(selected_sognatori)>0;
 select count(*) into v_total from public.dream_clash_players where room_id=p_room_id;
 v_cpu:=v_room.mode in ('1vcpu','2vcpu');
 if v_submitted=v_total then
   update public.dream_clash_rooms set status='active_selection',updated_at=now() where id=p_room_id;
 end if;
 return jsonb_build_object('ok',true,'ready',v_submitted=v_total,'submitted',v_submitted,'required',v_total);
end; $$;

create or replace function public.dream_clash_submit_active(p_room_id uuid,p_sognatore_ids text[])
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms; v_side text; v_side_players integer; v_required integer; v_total_players integer; v_confirmed integer; v_team text[];
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_room from public.dream_clash_rooms where id=p_room_id for update;
 if not found or v_room.status<>'active_selection' then raise exception 'NOT_SELECTING_STARTERS'; end if;
 select side,selected_sognatori into v_side,v_team from public.dream_clash_players where room_id=p_room_id and user_id=v_user;
 if v_side is null then raise exception 'NOT_A_ROOM_MEMBER'; end if;
 select count(*) into v_side_players from public.dream_clash_players where room_id=p_room_id and side=v_side;
 v_required:=case when v_side_players=1 then 2 else 1 end;
 if p_sognatore_ids is null or cardinality(p_sognatore_ids)<>v_required then raise exception 'INVALID_STARTER_COUNT'; end if;
 if exists(select 1 from unnest(p_sognatore_ids) x where not (x=any(v_team))) then raise exception 'STARTER_NOT_IN_YOUR_TEAM'; end if;
 if cardinality(p_sognatore_ids)<>(select count(distinct x) from unnest(p_sognatore_ids) x) then raise exception 'DUPLICATE_STARTER'; end if;
 if exists(select 1 from public.dream_clash_players p where p.room_id=p_room_id and p.side=v_side and p.user_id<>v_user and p.active_sognatore_ids && p_sognatore_ids) then raise exception 'STARTER_ALREADY_CHOSEN'; end if;
 update public.dream_clash_players set active_sognatore_ids=p_sognatore_ids,updated_at=now() where room_id=p_room_id and user_id=v_user;
 select count(*) into v_total_players from public.dream_clash_players where room_id=p_room_id;
 select count(*) into v_confirmed from public.dream_clash_players where room_id=p_room_id and cardinality(active_sognatore_ids)>0;
 if v_confirmed=v_total_players then
   update public.dream_clash_rooms set status='battle_ready',updated_at=now() where id=p_room_id;
 end if;
 return jsonb_build_object('ok',true,'ready',v_confirmed=v_total_players,'confirmed',v_confirmed,'required',v_total_players);
end; $$;

create or replace function public.p_sognatore_id_any(p_ids text[],p_id text)
returns boolean language sql immutable as $$ select coalesce(p_id=any(p_ids),false); $$;

create or replace function public.dream_clash_submit_action(p_room_id uuid,p_actor_id text,p_action jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms; v_side text; v_state jsonb; v_team jsonb; v_opp jsonb; v_actor jsonb; v_target text; v_type text; v_actions_key text; v_active_key text; v_other_actions_key text; v_other_active_key text; v_active_ids text[]; v_needed integer; v_have integer; v_enemy_needed integer; v_enemy_have integer; v_ready boolean;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_room from public.dream_clash_rooms where id=p_room_id for update;
 if not found then raise exception 'ROOM_NOT_FOUND'; end if;
 if v_room.status<>'battle' then raise exception 'BATTLE_NOT_ACCEPTING_ACTIONS'; end if;
 select side into v_side from public.dream_clash_players where room_id=p_room_id and user_id=v_user;
 if v_side is null then raise exception 'NOT_A_ROOM_MEMBER'; end if;
 v_state:=v_room.battle_state;
 v_team:=case when v_side='alpha' then v_state->'player_team' else v_state->'enemy_team' end;
 v_opp:=case when v_side='alpha' then v_state->'enemy_team' else v_state->'player_team' end;
 v_active_key:=case when v_side='alpha' then 'active_player_ids' else 'active_enemy_ids' end;
 v_actions_key:=case when v_side='alpha' then 'actions' else 'enemy_actions' end;
 v_other_active_key:=case when v_side='alpha' then 'active_enemy_ids' else 'active_player_ids' end;
 v_other_actions_key:=case when v_side='alpha' then 'enemy_actions' else 'actions' end;
 select value into v_actor from jsonb_array_elements(v_team) where value->>'id'=p_actor_id;
 if v_actor is null or coalesce((v_actor->>'fainted')::boolean,false) or coalesce((v_actor->>'hp')::integer,0)<=0 then raise exception 'ACTOR_NOT_AVAILABLE'; end if;
 if not exists(select 1 from public.dream_clash_players p where p.room_id=p_room_id and p.user_id=v_user and p_sognatore_id_any(p.selected_sognatori,p_actor_id)) then raise exception 'NOT_YOUR_SOGNATORE'; end if;
 if not exists(select 1 from jsonb_array_elements_text(v_state->v_active_key) a where a.value=p_actor_id) then raise exception 'ACTOR_NOT_ACTIVE'; end if;
 v_type:=p_action->>'type';
 if v_type is null or v_type not in ('attack','protect','switch') then raise exception 'INVALID_ACTION_TYPE'; end if;
 if v_type='protect' and coalesce((v_actor->>'protectedLastTurn')::boolean,false) then raise exception 'PROTECT_ALREADY_USED'; end if;
 if (v_state->v_actions_key) ? p_actor_id then raise exception 'ACTION_ALREADY_SUBMITTED'; end if;
 if v_type='attack' then
   v_target:=p_action->>'targetId';
   if not exists(
     select 1 from jsonb_array_elements_text(v_state->v_other_active_key) active
     join jsonb_array_elements(v_opp) e on e->>'id'=active.value
     where active.value=v_target and not coalesce((e->>'fainted')::boolean,false) and coalesce((e->>'hp')::integer,0)>0
   ) then raise exception 'INVALID_TARGET'; end if;
 elsif v_type='switch' then
   if coalesce((v_actor->>'cannotSwitch')::boolean,false) then raise exception 'SWITCH_DISABLED'; end if;
   v_target:=p_action->>'targetId';
   if not exists(select 1 from jsonb_array_elements(v_team) e where e->>'id'=v_target and not coalesce((e->>'fainted')::boolean,false) and coalesce((e->>'hp')::integer,0)>0) then raise exception 'INVALID_SWITCH_TARGET'; end if;
   if exists(select 1 from jsonb_array_elements_text(v_state->v_active_key) a where a.value=v_target) then raise exception 'SWITCH_TARGET_ALREADY_ACTIVE'; end if;
   if not exists(select 1 from public.dream_clash_players p where p.room_id=p_room_id and p.user_id=v_user and p_sognatore_id_any(p.selected_sognatori,v_target)) then raise exception 'NOT_YOUR_SWITCH_TARGET'; end if;
 end if;
 v_state:=jsonb_set(v_state,array[v_actions_key,p_actor_id],p_action,true);
 select array_agg(a.value) into v_active_ids from jsonb_array_elements_text(v_state->v_active_key) a
 join jsonb_array_elements(v_team) t on t->>'id'=a.value
 where not coalesce((t->>'fainted')::boolean,false) and coalesce((t->>'hp')::integer,0)>0;
 v_needed:=coalesce(cardinality(v_active_ids),0);
 select count(*) into v_have from unnest(coalesce(v_active_ids,'{}'::text[])) a(id) where (v_state->v_actions_key) ? a.id;
 v_ready:=v_needed>0 and v_have=v_needed;
 -- A human side must fill every KO slot that still has a living reserve before the next turn resolves.
 if v_ready and exists(
   select 1 from jsonb_array_elements_text(v_state->v_active_key) a
   join jsonb_array_elements(v_team) knocked on knocked->>'id'=a.value
   where (coalesce((knocked->>'fainted')::boolean,false) or coalesce((knocked->>'hp')::integer,0)<=0)
     and exists(select 1 from jsonb_array_elements(v_team) reserve
       where not coalesce((reserve->>'fainted')::boolean,false) and coalesce((reserve->>'hp')::integer,0)>0
         and not exists(select 1 from jsonb_array_elements_text(v_state->v_active_key) active where active.value=reserve->>'id'))
 ) then v_ready:=false; end if;
 if v_ready and not coalesce((v_state->>'enemy_is_cpu')::boolean,false) then
   select count(*) into v_enemy_needed from jsonb_array_elements(v_opp) t
     where t->>'id' in(select value from jsonb_array_elements_text(v_state->v_other_active_key))
       and not coalesce((t->>'fainted')::boolean,false) and coalesce((t->>'hp')::integer,0)>0;
   select count(*) into v_enemy_have from jsonb_array_elements_text(v_state->v_other_active_key) a
     where exists(select 1 from jsonb_array_elements(v_opp) t
       where t->>'id'=a.value and not coalesce((t->>'fainted')::boolean,false)
         and coalesce((t->>'hp')::integer,0)>0 and (v_state->v_other_actions_key) ? a.value);
   v_ready:=v_enemy_needed>0 and v_enemy_have=v_enemy_needed;
   if v_ready and exists(
     select 1 from jsonb_array_elements_text(v_state->v_other_active_key) a
     join jsonb_array_elements(v_opp) knocked on knocked->>'id'=a.value
     where (coalesce((knocked->>'fainted')::boolean,false) or coalesce((knocked->>'hp')::integer,0)<=0)
       and exists(select 1 from jsonb_array_elements(v_opp) reserve
         where not coalesce((reserve->>'fainted')::boolean,false) and coalesce((reserve->>'hp')::integer,0)>0
           and not exists(select 1 from jsonb_array_elements_text(v_state->v_other_active_key) active where active.value=reserve->>'id'))
   ) then v_ready:=false; end if;
 end if;
 update public.dream_clash_rooms set battle_state=v_state,updated_at=clock_timestamp() where id=p_room_id;
 return jsonb_build_object('ok',true,'ready',v_ready,'submitted',v_have,'required',v_needed);
end; $$;

create or replace function public.dream_clash_start_battle_internal(p_room_id uuid,p_battle_state jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_room public.dream_clash_rooms;
begin
 if coalesce(auth.jwt()->>'role',current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 select * into v_room from public.dream_clash_rooms where id=p_room_id for update;
 if not found then raise exception 'ROOM_NOT_FOUND'; end if;
 if v_room.status='battle' then return jsonb_build_object('ok',true,'already_started',true); end if;
 if v_room.status<>'battle_ready' then raise exception 'DREAM_CLASH_NOT_READY'; end if;
 if jsonb_array_length(p_battle_state->'player_team')<>4 or jsonb_array_length(p_battle_state->'enemy_team')<>4
   or jsonb_array_length(p_battle_state->'active_player_ids')<>2 or jsonb_array_length(p_battle_state->'active_enemy_ids')<>2 then
   raise exception 'INVALID_DREAM_CLASH_BATTLE_STATE';
 end if;
 update public.dream_clash_rooms set status='battle',battle_state=p_battle_state||jsonb_build_object('revision',1,'turn',1,'actions','{}'::jsonb,'enemy_actions','{}'::jsonb),turn_number=1,updated_at=now() where id=p_room_id;
 return jsonb_build_object('ok',true,'already_started',false);
end; $$;

create or replace function public.dream_clash_claim_resolution(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_room public.dream_clash_rooms; v_state jsonb; v_needed integer; v_have integer; v_enemy_needed integer; v_enemy_have integer;
begin
 if coalesce(auth.jwt()->>'role',current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 select * into v_room from public.dream_clash_rooms where id=p_room_id for update;
 if not found or v_room.status<>'battle' then raise exception 'BATTLE_NOT_RESOLVABLE'; end if;
 v_state:=v_room.battle_state;
 if exists(
   select 1 from jsonb_array_elements_text(v_state->'active_player_ids') a
   join jsonb_array_elements(v_state->'player_team') knocked on knocked->>'id'=a.value
   where (coalesce((knocked->>'fainted')::boolean,false) or coalesce((knocked->>'hp')::integer,0)<=0)
     and exists(select 1 from jsonb_array_elements(v_state->'player_team') reserve
       where not coalesce((reserve->>'fainted')::boolean,false) and coalesce((reserve->>'hp')::integer,0)>0
         and not exists(select 1 from jsonb_array_elements_text(v_state->'active_player_ids') active where active.value=reserve->>'id'))
 ) then raise exception 'KO_REPLACEMENT_REQUIRED'; end if;
 if not coalesce((v_state->>'enemy_is_cpu')::boolean,false) and exists(
   select 1 from jsonb_array_elements_text(v_state->'active_enemy_ids') a
   join jsonb_array_elements(v_state->'enemy_team') knocked on knocked->>'id'=a.value
   where (coalesce((knocked->>'fainted')::boolean,false) or coalesce((knocked->>'hp')::integer,0)<=0)
     and exists(select 1 from jsonb_array_elements(v_state->'enemy_team') reserve
       where not coalesce((reserve->>'fainted')::boolean,false) and coalesce((reserve->>'hp')::integer,0)>0
         and not exists(select 1 from jsonb_array_elements_text(v_state->'active_enemy_ids') active where active.value=reserve->>'id'))
 ) then raise exception 'KO_REPLACEMENT_REQUIRED'; end if;
 select count(*) into v_needed from jsonb_array_elements(v_state->'player_team') p where p->>'id' in(select value from jsonb_array_elements_text(v_state->'active_player_ids')) and not coalesce((p->>'fainted')::boolean,false) and coalesce((p->>'hp')::integer,0)>0;
 select count(*) into v_have from jsonb_array_elements_text(v_state->'active_player_ids') a
 join jsonb_array_elements(v_state->'player_team') p on p->>'id'=a.value
 where not coalesce((p->>'fainted')::boolean,false) and coalesce((p->>'hp')::integer,0)>0
   and (v_state->'actions') ? a.value;
 if v_have<v_needed then raise exception 'ACTIONS_INCOMPLETE'; end if;
 if not coalesce((v_state->>'enemy_is_cpu')::boolean,false) then
  select count(*) into v_enemy_needed from jsonb_array_elements(v_state->'enemy_team') p where p->>'id' in(select value from jsonb_array_elements_text(v_state->'active_enemy_ids')) and not coalesce((p->>'fainted')::boolean,false) and coalesce((p->>'hp')::integer,0)>0;
  select count(*) into v_enemy_have from jsonb_array_elements_text(v_state->'active_enemy_ids') a
   join jsonb_array_elements(v_state->'enemy_team') p on p->>'id'=a.value
   where not coalesce((p->>'fainted')::boolean,false) and coalesce((p->>'hp')::integer,0)>0
     and (v_state->'enemy_actions') ? a.value;
  if v_enemy_have<v_enemy_needed then raise exception 'ACTIONS_INCOMPLETE'; end if;
 end if;
 update public.dream_clash_rooms set status='resolving',updated_at=clock_timestamp() where id=p_room_id;
 return jsonb_build_object('ok',true,'battle_state',v_state,'revision',coalesce((v_state->>'revision')::integer,1));
end; $$;

create or replace function public.dream_clash_commit_resolution(p_room_id uuid,p_expected_revision integer,p_battle_state jsonb,p_result text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_room public.dream_clash_rooms; v_status text;
begin
 if coalesce(auth.jwt()->>'role',current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_result not in ('continue','won','lost') then raise exception 'INVALID_RESULT'; end if;
 select * into v_room from public.dream_clash_rooms where id=p_room_id for update;
 if not found or v_room.status<>'resolving' then raise exception 'NOT_RESOLVING'; end if;
 if coalesce((v_room.battle_state->>'revision')::integer,0)<>p_expected_revision then raise exception 'REVISION_CONFLICT'; end if;
 v_status:=case p_result when 'won' then 'won' when 'lost' then 'lost' else 'battle' end;
 update public.dream_clash_rooms set status=v_status,battle_state=p_battle_state||jsonb_build_object('revision',p_expected_revision+1),turn_number=coalesce((p_battle_state->>'turn')::integer,turn_number),updated_at=clock_timestamp() where id=p_room_id;
 return jsonb_build_object('ok',true,'status',v_status);
end; $$;

create or replace function public.dream_clash_release_resolution(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if coalesce(auth.jwt()->>'role',current_setting('request.jwt.claim.role',true),'')<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 update public.dream_clash_rooms set status='battle',updated_at=clock_timestamp() where id=p_room_id and status='resolving';
 return found;
end; $$;

create or replace function public.dream_clash_leave_room(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms; v_side text; v_remaining integer; v_status text;
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 select * into v_room from public.dream_clash_rooms where id=p_room_id for update;
 if not found then return jsonb_build_object('ok',true,'already_closed',true); end if;
 select side into v_side from public.dream_clash_players where room_id=p_room_id and user_id=v_user;
 if v_side is null then raise exception 'NOT_A_ROOM_MEMBER'; end if;
 if v_room.status in ('won','lost','cancelled') then return jsonb_build_object('ok',true,'already_finished',true,'status',v_room.status); end if;
 if v_room.status in ('battle','resolving') then
   -- Leaving during a match forfeits the leaver's side; the opponent wins.
   v_status:=case when v_side='alpha' then 'lost' else 'won' end;
   update public.dream_clash_rooms set status=v_status,updated_at=now(),
     battle_state=jsonb_set(coalesce(battle_state,'{}'::jsonb),'{forfeit}',jsonb_build_object('user_id',v_user,'side',v_side),true)
     where id=p_room_id;
   return jsonb_build_object('ok',true,'forfeit',true,'status',v_status);
 end if;
 if v_room.created_by=v_user then
   update public.dream_clash_rooms set status='cancelled',updated_at=now() where id=p_room_id;
   delete from public.dream_clash_players where room_id=p_room_id;
   return jsonb_build_object('ok',true,'cancelled',true);
 end if;
 delete from public.dream_clash_players where room_id=p_room_id and user_id=v_user;
 select count(*) into v_remaining from public.dream_clash_players where room_id=p_room_id;
 if v_remaining=0 then
   update public.dream_clash_rooms set status='cancelled',updated_at=now() where id=p_room_id;
 else
   update public.dream_clash_rooms set status='waiting',updated_at=now() where id=p_room_id;
 end if;
 return jsonb_build_object('ok',true,'left',true);
end; $$;

create or replace function public.dream_clash_cancel(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid();
begin
 if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
 if not exists(select 1 from public.dream_clash_rooms where id=p_room_id and created_by=v_user and status in('waiting','team_selection','battle_ready','battle')) then raise exception 'ONLY_CREATOR_CAN_CANCEL'; end if;
 update public.dream_clash_rooms set status='cancelled',updated_at=now() where id=p_room_id;
 return true;
end; $$;

revoke all on function public.dream_clash_create_room(text,text),public.dream_clash_join_room(text),public.dream_clash_find_public_match(text),public.dream_clash_submit_team(uuid,text[]),public.dream_clash_submit_active(uuid,text[]),public.dream_clash_submit_action(uuid,text,jsonb),public.dream_clash_leave_room(uuid),public.dream_clash_cancel(uuid) from public,anon;
grant execute on function public.dream_clash_create_room(text,text),public.dream_clash_join_room(text),public.dream_clash_find_public_match(text),public.dream_clash_submit_team(uuid,text[]),public.dream_clash_submit_active(uuid,text[]),public.dream_clash_submit_action(uuid,text,jsonb),public.dream_clash_leave_room(uuid),public.dream_clash_cancel(uuid) to authenticated;
revoke all on function public.dream_clash_start_battle_internal(uuid,jsonb),public.dream_clash_claim_resolution(uuid),public.dream_clash_commit_resolution(uuid,integer,jsonb,text),public.dream_clash_release_resolution(uuid) from public,anon,authenticated;
grant execute on function public.dream_clash_start_battle_internal(uuid,jsonb),public.dream_clash_claim_resolution(uuid),public.dream_clash_commit_resolution(uuid,integer,jsonb,text),public.dream_clash_release_resolution(uuid) to service_role;
notify pgrst,'reload schema';

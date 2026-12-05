-- City XIV: use wall-clock freshness after room-lock waits.
-- PostgreSQL now() is transaction-start time; long lock waits can make heartbeat
-- refreshes stale immediately and cause the active roster to miss the caller.
-- Source-derived replacements: no logic changes beyond timestamp semantics.

create or replace function public.cityxiv_set_ready(p_room_id uuid,p_ready boolean)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_status text;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select status into v_status from public.cityxiv_rooms where id=p_room_id for update;
  if v_status is distinct from 'waiting' then raise exception 'Lobby is no longer open'; end if;
  update public.cityxiv_room_players set ready=p_ready,last_seen=clock_timestamp() where room_id=p_room_id and user_id=auth.uid();
  if not found then raise exception 'Not a room member'; end if;
  return true;
end $$;

create or replace function public.cityxiv_start_room(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_room public.cityxiv_rooms; v_count integer; v_ready integer; v_host_seen timestamptz;
begin
  select * into v_room from public.cityxiv_rooms where id=p_room_id for update;
  if not found then raise exception 'Room not found'; end if;
  update public.cityxiv_room_players set last_seen=clock_timestamp() where room_id=p_room_id and user_id=auth.uid();
  if not found then raise exception 'Not a room member'; end if;
  if v_room.host_id<>auth.uid() then
    select last_seen into v_host_seen from public.cityxiv_room_players where room_id=p_room_id and user_id=v_room.host_id;
    if v_host_seen is not null and v_host_seen>clock_timestamp()-interval '90 seconds' then raise exception 'Host only'; end if;
    update public.cityxiv_rooms set host_id=auth.uid(),updated_at=clock_timestamp() where id=p_room_id;
  end if;
  if v_room.status<>'waiting' then raise exception 'Room already started'; end if;
  select count(*),count(*) filter(where ready) into v_count,v_ready from public.cityxiv_room_players where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds';
  if v_count<2 or v_count>v_room.max_players or v_ready<>v_count then raise exception '2–5 players must all be ready'; end if;
  update public.cityxiv_rooms set status='playing',updated_at=clock_timestamp(),expires_at=clock_timestamp()+interval '24 hours' where id=p_room_id;
  return true;
end $$;

create or replace function public.cityxiv_action(p_room_id uuid,p_action text,p_character_id text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  v_user uuid:=auth.uid(); v_room public.cityxiv_rooms; v_state jsonb; v_players jsonb; v_player jsonb;
  v_active text; v_bench text; v_stats jsonb; v_enemy jsonb; v_damage integer; v_hp integer;
  v_stage integer; v_used integer; v_count integer; v_all_done boolean; v_key text; v_member jsonb;
  v_raw integer; v_def integer; v_guard boolean; v_newhp integer; v_log jsonb; v_flag text; v_phase text; v_minor_hp integer; v_minor_damage integer; v_minor_reward integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_action not in ('explore','talk','fight_minor','attack','attack_area','protect','recover','recruit','switch') then raise exception 'Invalid action'; end if;
  if p_action='recruit' then raise exception 'Recruitment must be offered and decided by the party'; end if;
  if p_action='recruit' and public.cityxiv_character_stats(p_character_id) is null then raise exception 'Invalid Sognatore'; end if;
  select * into v_room from public.cityxiv_rooms where id=p_room_id and status='playing' for update;
  if not found or not exists(select 1 from public.cityxiv_room_players where room_id=p_room_id and user_id=v_user) then raise exception 'Not a playing member'; end if;
  update public.cityxiv_room_players set last_seen=clock_timestamp() where room_id=p_room_id and user_id=v_user;
  v_state:=v_room.game_state;
  v_phase:=coalesce(v_state->>'phase','players');
  if v_phase<>'players' then raise exception 'Players phase is closed'; end if;
  if coalesce((v_state->>'lost')::boolean,false) or coalesce((v_state->>'won')::boolean,false) then raise exception 'Expedition is over'; end if;
  v_players:=v_state->'players'; v_player:=v_players->v_user::text;
  if v_player is null then raise exception 'Player state missing'; end if;
  v_active:=v_player->>'active'; v_bench:=v_player->>'bench';
  if coalesce((v_player->>'hp')::integer,0)<=0 then
    -- Recover is allowed to revive a player whose active and bench are both KO,
    -- preventing an incapacitated member from permanently stalling the 3-action phase.
    if p_action='recover' then
      null;
    elsif v_bench is null or coalesce((v_player->>'bench_hp')::integer,0)<=0 then
      raise exception 'No living Sognatore';
    elsif p_action<>'switch' then
      raise exception 'Switch or recover before acting';
    end if;
  end if;
  v_used:=coalesce((v_player->>'actions_used')::integer,0); if v_used>=3 then raise exception 'No actions left this round'; end if;
  v_stage:=coalesce((v_state->>'stage')::integer,0); v_active:=v_player->>'active'; v_bench:=v_player->>'bench'; v_enemy:=v_state->'enemy';
  if v_enemy is not null and coalesce((v_enemy->>'hp')::integer,0)>0 then
    if p_action not in ('attack','attack_area','protect','recover','switch') then raise exception 'Combat actions are required while the zone enemy is active'; end if;
  elsif p_action not in ('explore','talk','fight_minor','recover','switch') then
    raise exception 'Choose Explore, a minor fight, or Talk during zone preparation';
  end if;
  if p_action='explore' then
    v_state:=jsonb_set(v_state,'{explores}',to_jsonb(coalesce((v_state->>'explores')::integer,0)+1),true);
    -- Count exploration independently in each zone; do not carry a previous zone's
    -- discoveries into the next zone's shared treasure threshold.
    v_flag:='explores_stage_'||v_stage;
    v_count:=coalesce((v_state->'flags'->>v_flag)::integer,0)+1;
    v_state:=jsonb_set(v_state,array['flags',v_flag],to_jsonb(v_count),true);
    v_flag:='explored_stage_'||v_stage;
    v_state:=jsonb_set(v_state,array['flags',v_flag],to_jsonb(true),true);
    v_state:=jsonb_set(v_state,'{zone_progress}',to_jsonb(coalesce((v_state->>'zone_progress')::integer,0)+1),true);
    if v_count>=2 and not coalesce((v_state->'flags'->>('shared_treasure_stage_'||v_stage))::boolean,false) then
      v_state:=jsonb_set(v_state,array['flags','shared_treasure_stage_'||v_stage],to_jsonb(true),true);
      v_state:=jsonb_set(v_state,'{coins}',to_jsonb(coalesce((v_state->>'coins')::integer,0)+20),true);
      v_state:=jsonb_set(v_state,'{treasure_count}',to_jsonb(coalesce((v_state->>'treasure_count')::integer,0)+1),true);
    end if;
    if v_stage=0 then
      v_state:=jsonb_set(v_state,'{clues}',to_jsonb(coalesce((v_state->>'clues')::integer,0)+1),true);
    elsif v_stage in (1,2) and (v_enemy is null or coalesce((v_enemy->>'hp')::integer,0)<=0) and not coalesce((v_state->'flags'->>('enemy_spawned_stage_'||v_stage))::boolean,false) then
      select count(*) into v_count from public.cityxiv_room_players where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds';
      v_hp:=case v_stage when 1 then 20+v_count*5 else 30+v_count*6 end;
      v_enemy:=jsonb_build_object('name',case v_stage when 1 then 'Custode delle Radici' else 'Sentinella dell’Archivio' end,'hp',v_hp,'max',v_hp,'phase',1,'rewarded',false);
      v_state:=jsonb_set(v_state,'{enemy}',v_enemy,true);
      v_state:=jsonb_set(v_state,array['flags','enemy_spawned_stage_'||v_stage],to_jsonb(true),true);
    end if;
  elsif p_action='talk' then
    v_flag:='talk_reward_'||v_user::text||'_stage_'||v_stage;
    if coalesce((v_state->'flags'->>v_flag)::boolean,false) then raise exception 'Talk reward already claimed in this zone'; end if;
    v_state:=jsonb_set(v_state,'{clues}',to_jsonb(coalesce((v_state->>'clues')::integer,0)+1),true);
    v_state:=jsonb_set(v_state,'{zone_progress}',to_jsonb(coalesce((v_state->>'zone_progress')::integer,0)+1),true);
    v_state:=jsonb_set(v_state,'{coins}',to_jsonb(coalesce((v_state->>'coins')::integer,0)+5),true);
    v_state:=jsonb_set(v_state,array['flags',v_flag],to_jsonb(true),true);
  elsif p_action='fight_minor' then
    v_flag:='minor_fight_'||v_user::text||'_stage_'||v_stage;
    if coalesce((v_state->'flags'->>v_flag)::boolean,false) then raise exception 'Minor fight already completed in this zone'; end if;
    v_stats:=public.cityxiv_character_stats(v_active); if v_stats is null then raise exception 'Invalid active character'; end if;
    v_minor_hp:=8+v_stage*4;
    v_damage:=greatest(3,round((coalesce((v_stats->>'att')::numeric,1)*.75+coalesce((v_stats->>'vel')::numeric,1)*.15)::numeric)::integer);
    v_hp:=greatest(0,v_minor_hp-v_damage);
    v_minor_damage:=case when v_hp>0 then greatest(1,4+v_stage*2-floor(coalesce((v_stats->>'dif')::integer,1)/5)::integer) else 0 end;
    v_player:=jsonb_set(v_player,'{hp}',to_jsonb(greatest(0,coalesce((v_player->>'hp')::integer,20)-v_minor_damage)),true);
    v_minor_reward:=case when v_hp=0 then 15+v_stage*5 else 5 end;
    v_state:=jsonb_set(v_state,array['flags',v_flag],to_jsonb(true),true);
    v_player:=jsonb_set(v_player,'{xp}',to_jsonb(coalesce((v_player->>'xp')::integer,0)+v_minor_reward),true);
    v_state:=jsonb_set(v_state,'{minor_fights}',to_jsonb(coalesce((v_state->>'minor_fights')::integer,0)+1),true);
    v_state:=jsonb_set(v_state,'{zone_progress}',to_jsonb(coalesce((v_state->>'zone_progress')::integer,0)+2),true);
    if v_hp=0 then v_state:=jsonb_set(v_state,'{coins}',to_jsonb(coalesce((v_state->>'coins')::integer,0)+5+v_stage*2),true); end if;
  elsif p_action='attack' or p_action='attack_area' then
    if v_enemy is null or coalesce((v_enemy->>'hp')::integer,0)<=0 then raise exception 'No active enemy'; end if;
    v_stats:=public.cityxiv_character_stats(v_active); if v_stats is null then raise exception 'Invalid active character'; end if;
    v_damage:=greatest(2,round((coalesce((v_stats->>'att')::numeric,1)*.65+coalesce((v_stats->>'vel')::numeric,1)*.15-coalesce((v_stats->>'dif')::numeric,1)*.08)::numeric)::integer)+(case when coalesce((v_player->'equipment'->>'weapon')::boolean,false) then 2 else 0 end)+(case when coalesce((v_player->'equipment'->>'amulet')::boolean,false) then 1 else 0 end);
    if p_action='attack_area' then v_damage:=greatest(2,floor(v_damage*.65)::integer); end if;
    v_hp:=greatest(0,coalesce((v_enemy->>'hp')::integer,0)-v_damage);
    v_enemy:=jsonb_set(v_enemy,'{hp}',to_jsonb(v_hp),true);
    if v_hp=0 and not coalesce((v_enemy->>'rewarded')::boolean,false) then
      v_enemy:=jsonb_set(v_enemy,'{rewarded}',to_jsonb(true),true);
      v_state:=jsonb_set(v_state,'{coins}',to_jsonb(coalesce((v_state->>'coins')::integer,0)+25),true);
      for v_key,v_member in select key,value from jsonb_each(v_players) loop
        v_member:=jsonb_set(v_member,'{xp}',to_jsonb(coalesce((v_member->>'xp')::integer,0)+30),true);
        v_players:=jsonb_set(v_players,array[v_key],v_member,true);
      end loop;
      v_player:=v_players->v_user::text;
    end if;
    v_state:=jsonb_set(v_state,'{enemy}',v_enemy,true);
  elsif p_action='protect' then
    v_player:=jsonb_set(v_player,'{guard}',to_jsonb(true),true);
  elsif p_action='recover' then
    v_player:=jsonb_set(v_player,'{hp}',to_jsonb(least(20,coalesce((v_player->>'hp')::integer,20)+5)),true);
    v_player:=jsonb_set(v_player,'{guard}',to_jsonb(false),true);
  elsif p_action='recruit' then
    if v_bench is not null then raise exception 'Bench already occupied'; end if;
    for v_key,v_member in select key,value from jsonb_each(v_players) loop
      if (v_member->>'active')=p_character_id or (v_member->>'bench')=p_character_id then raise exception 'Character already in party'; end if;
    end loop;
    v_player:=jsonb_set(v_player,'{bench}',to_jsonb(p_character_id),true);
    v_player:=jsonb_set(v_player,'{bench_hp}',to_jsonb(20),true);
  elsif p_action='switch' then
    if v_bench is null then raise exception 'No bench Sognatore'; end if;
    v_newhp:=coalesce((v_player->>'hp')::integer,20);
    v_player:=jsonb_set(v_player,'{active}',to_jsonb(v_bench),true);
    v_player:=jsonb_set(v_player,'{bench}',to_jsonb(v_active),true);
    v_player:=jsonb_set(v_player,'{hp}',to_jsonb(coalesce((v_player->>'bench_hp')::integer,20)),true);
    v_player:=jsonb_set(v_player,'{bench_hp}',to_jsonb(v_newhp),true);
    v_player:=jsonb_set(v_player,'{guard}',to_jsonb(false),true);
  end if;
  v_player:=jsonb_set(v_player,'{actions_used}',to_jsonb(v_used+1),true);
  v_players:=jsonb_set(v_players,array[v_user::text],v_player,true);
  v_state:=jsonb_set(v_state,'{players}',v_players,true);
  v_log:=coalesce(v_state->'log','[]'::jsonb)||jsonb_build_array(jsonb_build_object('action',p_action,'user_id',v_user,'at',clock_timestamp()));
  v_state:=jsonb_set(v_state,'{log}',v_log,true);
  select count(*) into v_count from public.cityxiv_room_players where room_id=p_room_id;
  select count(*) into v_count from public.cityxiv_room_players where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds';
  v_all_done:=v_count>0;
  for v_key in select user_id::text from public.cityxiv_room_players where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds' loop
    v_member:=v_players->v_key;
    if v_member is null or coalesce((v_member->>'actions_used')::integer,0)<3 then v_all_done:=false; exit; end if;
  end loop;
  if v_all_done then v_state:=jsonb_set(v_state,'{phase}',to_jsonb('enemy'),true); end if;
  update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp() where id=p_room_id;
  return v_state;
end $$;

create or replace function public.cityxiv_enemy_turn(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_room public.cityxiv_rooms; v_state jsonb; v_players jsonb; v_enemy jsonb; v_stage integer; v_count integer; v_key text; v_member jsonb; v_stats jsonb; v_raw integer; v_def integer; v_damage integer; v_newhp integer; v_all_done boolean; v_host_seen timestamptz;
begin
  select * into v_room from public.cityxiv_rooms where id=p_room_id and status='playing' for update;
  if not found then raise exception 'Room not found or inactive'; end if;
  update public.cityxiv_room_players set last_seen=clock_timestamp() where room_id=p_room_id and user_id=auth.uid();
  if not found then raise exception 'Not a room member'; end if;
  if v_room.host_id<>auth.uid() then
    select last_seen into v_host_seen from public.cityxiv_room_players where room_id=p_room_id and user_id=v_room.host_id;
    if v_host_seen is not null and v_host_seen>clock_timestamp()-interval '90 seconds' then raise exception 'Host only'; end if;
    update public.cityxiv_rooms set host_id=auth.uid(),updated_at=clock_timestamp() where id=p_room_id;
  end if;
  v_state:=v_room.game_state;
  if coalesce(v_state->>'phase','players')<>'enemy' then return v_state; end if;
  v_players:=v_state->'players'; v_enemy:=v_state->'enemy'; v_stage:=coalesce((v_state->>'stage')::integer,0);
  select count(*) into v_count from public.cityxiv_room_players where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds';
  if v_enemy is not null and coalesce((v_enemy->>'hp')::integer,0)>0 then
    v_raw:=case when v_stage=3 and coalesce((v_enemy->>'phase')::integer,1)=2 then 8+floor(v_count*2)::integer else 5+floor(v_count*1.5)::integer end;
    for v_key,v_member in select key,value from jsonb_each(v_players) loop
      if exists(select 1 from public.cityxiv_room_players where room_id=p_room_id and user_id=v_key::uuid and last_seen>clock_timestamp()-interval '90 seconds') then
        v_stats:=public.cityxiv_character_stats(v_member->>'active'); v_def:=coalesce((v_stats->>'dif')::integer,1)+(case when coalesce((v_member->'equipment'->>'armor')::boolean,false) then 2 else 0 end)+(case when coalesce((v_member->'equipment'->>'amulet')::boolean,false) then 1 else 0 end);
        v_damage:=greatest(1,v_raw-floor(v_def/5)::integer);
        if coalesce((v_member->>'guard')::boolean,false) then v_damage:=ceil(v_damage/2.0)::integer; end if;
        v_newhp:=greatest(0,coalesce((v_member->>'hp')::integer,20)-v_damage);
        v_member:=jsonb_set(v_member,'{hp}',to_jsonb(v_newhp),true);
      end if;
      -- Reset round counters even for offline players; preserve their HP.
      v_member:=jsonb_set(v_member,'{guard}',to_jsonb(false),true);
      v_member:=jsonb_set(v_member,'{actions_used}',to_jsonb(0),true);
      v_players:=jsonb_set(v_players,array[v_key],v_member,true);
    end loop;
    v_state:=jsonb_set(v_state,'{players}',v_players,true);
    if v_stage=3 and coalesce((v_enemy->>'hp')::integer,0)<=coalesce((v_enemy->>'max')::integer,1)/2 and coalesce((v_enemy->>'phase')::integer,1)=1 then
      v_enemy:=jsonb_set(v_enemy,'{phase}',to_jsonb(2),true); v_state:=jsonb_set(v_state,'{enemy}',v_enemy,true);
    end if;
    v_all_done:=true;
    for v_key in select user_id::text from public.cityxiv_room_players where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds' loop
      v_member:=v_players->v_key;
      if coalesce((v_member->>'hp')::integer,0)>0 or (v_member->>'bench') is not null and coalesce((v_member->>'bench_hp')::integer,0)>0 then v_all_done:=false; exit; end if;
    end loop;
    if v_all_done and v_count>0 then v_state:=jsonb_set(v_state,'{lost}',to_jsonb(true),true); end if;
  else
    for v_key,v_member in select key,value from jsonb_each(v_players) loop
      v_member:=jsonb_set(v_member,'{actions_used}',to_jsonb(0),true); v_member:=jsonb_set(v_member,'{guard}',to_jsonb(false),true);
      v_players:=jsonb_set(v_players,array[v_key],v_member,true);
    end loop;
    v_state:=jsonb_set(v_state,'{players}',v_players,true);
  end if;
  v_state:=jsonb_set(v_state,'{phase}',to_jsonb('players'),true);
  v_state:=jsonb_set(v_state,'{round}',to_jsonb(coalesce((v_state->>'round')::integer,1)+1),true);
  update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp() where id=p_room_id;
  return v_state;
end $$;

create or replace function public.cityxiv_boss_prep_action(p_room_id uuid,p_action text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $cityxiv_prep_action$
declare v_user uuid:=auth.uid(); v_room public.cityxiv_rooms; v_state jsonb; v_players jsonb; v_player jsonb; v_member jsonb; v_key text; v_active text; v_bench text; v_hp integer; v_flag text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if p_action not in ('recover','switch','equip_weapon','equip_armor','equip_amulet','npc_aid') then raise exception 'Invalid preparation action'; end if;
  select * into v_room from public.cityxiv_rooms where id=p_room_id and status='playing' for update;
  if not found or not exists(select 1 from public.cityxiv_room_players where room_id=p_room_id and user_id=v_user) then raise exception 'Not a playing member'; end if;
  update public.cityxiv_room_players set last_seen=clock_timestamp() where room_id=p_room_id and user_id=v_user;
  v_state:=v_room.game_state;
  if coalesce((v_state->>'stage')::integer,0)<>3 or coalesce(v_state->>'phase','')<>'prep' or coalesce(v_state->'enemy','null'::jsonb)<>'null'::jsonb then raise exception 'Boss preparation is closed'; end if;
  v_players:=coalesce(v_state->'players','{}'::jsonb); v_player:=v_players->v_user::text;
  if v_player is null then raise exception 'Player state missing'; end if;
  if p_action='recover' then
    v_player:=jsonb_set(v_player,'{hp}',to_jsonb(20),true);
    v_player:=jsonb_set(v_player,'{bench_hp}',to_jsonb(20),true);
    v_player:=jsonb_set(v_player,'{guard}',to_jsonb(false),true);
  elsif p_action='switch' then
    v_active:=v_player->>'active'; v_bench:=v_player->>'bench';
    if v_bench is null then raise exception 'No bench Sognatore'; end if;
    v_hp:=coalesce((v_player->>'hp')::integer,20);
    v_player:=jsonb_set(v_player,'{active}',to_jsonb(v_bench),true);
    v_player:=jsonb_set(v_player,'{bench}',to_jsonb(v_active),true);
    v_player:=jsonb_set(v_player,'{hp}',to_jsonb(coalesce((v_player->>'bench_hp')::integer,20)),true);
    v_player:=jsonb_set(v_player,'{bench_hp}',to_jsonb(v_hp),true);
  elsif p_action in ('equip_weapon','equip_armor','equip_amulet') then
    v_player:=jsonb_set(v_player,'{equipment}',coalesce(v_player->'equipment','{"weapon":false,"armor":false,"amulet":false}'::jsonb),true);
    if p_action='equip_weapon' then v_player:=jsonb_set(v_player,'{equipment,weapon}',to_jsonb(true),true);
    elsif p_action='equip_armor' then v_player:=jsonb_set(v_player,'{equipment,armor}',to_jsonb(true),true);
    else v_player:=jsonb_set(v_player,'{equipment,amulet}',to_jsonb(true),true); end if;
  elsif p_action='npc_aid' then
    v_flag:='boss_aid_stage_3';
    if coalesce((v_state->'flags'->>v_flag)::boolean,false) then raise exception 'The Custode has already helped this expedition'; end if;
    for v_key,v_member in select key,value from jsonb_each(v_players) loop
      v_member:=jsonb_set(v_member,'{guard}',to_jsonb(true),true);
      v_players:=jsonb_set(v_players,array[v_key],v_member,true);
    end loop;
    v_state:=jsonb_set(v_state,array['flags',v_flag],to_jsonb(true),true);
  end if;
  if p_action<>'npc_aid' then v_players:=jsonb_set(v_players,array[v_user::text],v_player,true); end if;
  v_state:=jsonb_set(v_state,'{players}',v_players,true);
  v_state:=jsonb_set(v_state,'{prep_ready}','{}'::jsonb,true);
  v_state:=jsonb_set(v_state,'{log}',coalesce(v_state->'log','[]'::jsonb)||jsonb_build_array(jsonb_build_object('action','prep_'||p_action,'user_id',v_user,'at',clock_timestamp())),true);
  update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp() where id=p_room_id;
  return v_state;
end $cityxiv_prep_action$;

create or replace function public.cityxiv_boss_prep_ready(p_room_id uuid,p_ready boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $cityxiv_prep_ready$
declare v_user uuid:=auth.uid(); v_room public.cityxiv_rooms; v_state jsonb;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_room from public.cityxiv_rooms where id=p_room_id and status='playing' for update;
  if not found or not exists(select 1 from public.cityxiv_room_players where room_id=p_room_id and user_id=v_user) then raise exception 'Not a playing member'; end if;
  update public.cityxiv_room_players set last_seen=clock_timestamp() where room_id=p_room_id and user_id=v_user;
  v_state:=v_room.game_state;
  if coalesce((v_state->>'stage')::integer,0)<>3 or coalesce(v_state->>'phase','')<>'prep' or coalesce(v_state->'enemy','null'::jsonb)<>'null'::jsonb then raise exception 'Boss preparation is closed'; end if;
  v_state:=jsonb_set(v_state,'{prep_ready}',coalesce(v_state->'prep_ready','{}'::jsonb),true);
  v_state:=jsonb_set(v_state,array['prep_ready',v_user::text],to_jsonb(p_ready),true);
  update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp() where id=p_room_id;
  return v_state;
end $cityxiv_prep_ready$;

create or replace function public.cityxiv_boss_start(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $cityxiv_boss_start$
declare v_user uuid:=auth.uid(); v_room public.cityxiv_rooms; v_state jsonb; v_players jsonb; v_key text; v_count integer; v_member jsonb; v_enemy jsonb; v_host_seen timestamptz;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select * into v_room from public.cityxiv_rooms where id=p_room_id and status='playing' for update;
  if not found then raise exception 'Room not active'; end if;
  update public.cityxiv_room_players set last_seen=clock_timestamp() where room_id=p_room_id and user_id=v_user;
  if not found then raise exception 'Not a room member'; end if;
  if v_room.host_id<>v_user then
    select last_seen into v_host_seen from public.cityxiv_room_players where room_id=p_room_id and user_id=v_room.host_id;
    if v_host_seen is not null and v_host_seen>clock_timestamp()-interval '90 seconds' then raise exception 'Host only'; end if;
    update public.cityxiv_rooms set host_id=v_user,updated_at=clock_timestamp() where id=p_room_id;
  end if;
  v_state:=v_room.game_state;
  if coalesce((v_state->>'stage')::integer,0)<>3 or coalesce(v_state->>'phase','')<>'prep' or coalesce(v_state->'enemy','null'::jsonb)<>'null'::jsonb then raise exception 'Boss preparation is closed'; end if;
  select count(*) into v_count from public.cityxiv_room_players where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds';
  -- A room is created with at least two players, but a single fresh member
  -- may continue after others disconnect; stale members do not block boss entry.
  if v_count<1 or v_count>5 then raise exception 'At least one active player required to start the boss'; end if;
  for v_key in select user_id::text from public.cityxiv_room_players where room_id=p_room_id and last_seen>clock_timestamp()-interval '90 seconds' loop
    if not (v_state->'players' ? v_key) then raise exception 'Player state missing'; end if;
    if coalesce((v_state->'prep_ready'->>v_key)::boolean,false) is not true then raise exception 'Every active party member must be ready'; end if;
  end loop;
  v_players:=coalesce(v_state->'players','{}'::jsonb);
  for v_key,v_member in select key,value from jsonb_each(v_players) loop
    v_member:=jsonb_set(v_member,'{actions_used}',to_jsonb(0),true);
    v_players:=jsonb_set(v_players,array[v_key],v_member,true);
  end loop;
  v_enemy:=jsonb_build_object('name','Sigillo Vivente','hp',70+v_count*15,'max',70+v_count*15,'phase',1,'rewarded',false);
  v_state:=jsonb_set(v_state,'{players}',v_players,true);
  v_state:=jsonb_set(v_state,'{enemy}',v_enemy,true);
  v_state:=jsonb_set(v_state,'{phase}',to_jsonb('players'),true);
  v_state:=jsonb_set(v_state,'{round}',to_jsonb(1),true);
  v_state:=jsonb_set(v_state,'{prep_ready}','{}'::jsonb,true);
  v_state:=jsonb_set(v_state,'{boss_prep_started}',to_jsonb(true),true);
  update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp() where id=p_room_id;
  return v_state;
end $cityxiv_boss_start$;

create or replace function public.cityxiv_ping(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.cityxiv_rooms; v_host_seen timestamptz; v_next uuid;
begin
  -- Lock the room before the member row so heartbeat, leave and action RPCs
  -- follow the same lock order and avoid a room/player deadlock.
  select * into v_room from public.cityxiv_rooms where id=p_room_id for update;
  if not found then raise exception 'Room not found'; end if;
  update public.cityxiv_room_players set last_seen=clock_timestamp() where room_id=p_room_id and user_id=v_user;
  if not found then raise exception 'Not a room member'; end if;
  select last_seen into v_host_seen from public.cityxiv_room_players where room_id=p_room_id and user_id=v_room.host_id;
  if v_room.host_id<>v_user and (v_host_seen is null or v_host_seen<clock_timestamp()-interval '90 seconds') then
    select user_id into v_next from public.cityxiv_room_players where room_id=p_room_id and user_id<>v_room.host_id and last_seen>clock_timestamp()-interval '90 seconds' order by last_seen desc,joined_at limit 1;
    if v_next is not null then update public.cityxiv_rooms set host_id=v_next,updated_at=clock_timestamp() where id=p_room_id; end if;
  end if;
  return true;
end $$;

create or replace function public.cityxiv_join_room(p_room_code text,p_player_name text,p_character_id text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.cityxiv_rooms; v_count integer; v_state jsonb; v_name text;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if public.cityxiv_character_stats(p_character_id) is null then raise exception 'Invalid Sognatore'; end if;
  v_name:=left(coalesce(nullif(trim(p_player_name),''),'Player'),32);
  select * into v_room from public.cityxiv_rooms where room_code=upper(trim(p_room_code)) and status='waiting' and expires_at>clock_timestamp() for update;
  if not found then raise exception 'Room not found or already started'; end if;
  if exists(select 1 from public.cityxiv_room_players where room_id=v_room.id and user_id=v_user) then return v_room.id; end if;
  select count(*) into v_count from public.cityxiv_room_players where room_id=v_room.id;
  if v_count>=v_room.max_players then raise exception 'Room is full'; end if;
  insert into public.cityxiv_room_players(room_id,user_id,player_name,character_id,ready)
  values(v_room.id,v_user,v_name,p_character_id,false);
  v_state:=v_room.game_state;
  v_state:=jsonb_set(v_state,'{players}',coalesce(v_state->'players','{}'::jsonb)||jsonb_build_object(v_user::text,jsonb_build_object('active',p_character_id,'bench',null,'hp',20,'bench_hp',20,'actions_used',0,'guard',false,'xp',0,'level',1,'equipment',jsonb_build_object('weapon',false,'armor',false,'amulet',false))),true);
  update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp() where id=v_room.id;
  return v_room.id;
end $$;

create or replace function public.cityxiv_leave_room(p_room_id uuid)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_room public.cityxiv_rooms; v_next uuid; v_state jsonb; v_count integer;
begin
  select * into v_room from public.cityxiv_rooms where id=p_room_id for update;
  if not found or not exists(select 1 from public.cityxiv_room_players where room_id=p_room_id and user_id=v_user) then return true; end if;
  delete from public.cityxiv_room_players where room_id=p_room_id and user_id=v_user;
  select count(*) into v_count from public.cityxiv_room_players where room_id=p_room_id;
  if v_count=0 then delete from public.cityxiv_rooms where id=p_room_id; return true; end if;
  if v_room.host_id=v_user then
    select user_id into v_next from public.cityxiv_room_players where room_id=p_room_id order by joined_at limit 1;
    update public.cityxiv_rooms set host_id=v_next,updated_at=clock_timestamp() where id=p_room_id;
  end if;
  v_state:=v_room.game_state; v_state:=jsonb_set(v_state,'{players}',coalesce(v_state->'players','{}'::jsonb)-v_user::text,true);
  update public.cityxiv_rooms set game_state=v_state,updated_at=clock_timestamp() where id=p_room_id;
  return true;
end $$;

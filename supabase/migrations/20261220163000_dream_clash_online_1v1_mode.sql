alter table public.dream_clash_rooms
  drop constraint if exists dream_clash_rooms_mode_check;
alter table public.dream_clash_rooms
  add constraint dream_clash_rooms_mode_check
  check (mode = any (array['1vcpu','1v1','2vcpu','2v1','2v2']::text[]));

create or replace function public.dream_clash_create_room(p_mode text, p_room_code text default null)
returns jsonb language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms;
  v_code text:=nullif(upper(trim(coalesce(p_room_code,''))),'');
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_mode not in ('1vcpu','1v1','2vcpu','2v1','2v2') then raise exception 'INVALID_DREAM_CLASH_MODE'; end if;
  if v_code is not null and (length(v_code)<>6 or v_code !~ '^[A-HJ-NP-Z2-9]{6}$') then raise exception 'INVALID_ROOM_CODE'; end if;
  insert into public.dream_clash_rooms(mode,room_code,created_by) values(p_mode,v_code,v_user) returning * into v_room;
  insert into public.dream_clash_players(room_id,user_id,side) values(v_room.id,v_user,'alpha');
  if p_mode='1vcpu' then
    update public.dream_clash_rooms set status='team_selection',updated_at=now() where id=v_room.id;
    v_room.status:='team_selection';
  end if;
  return jsonb_build_object('ok',true,'room_id',v_room.id,'room_code',v_room.room_code,'side','alpha','status',v_room.status);
end;
$function$;

create or replace function public.dream_clash_find_public_match(p_mode text)
returns jsonb language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms;
  v_count integer; v_alpha_count integer; v_beta_count integer; v_side text; v_max integer;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_mode not in ('1v1','2vcpu','2v1','2v2') then raise exception 'INVALID_DREAM_CLASH_MODE'; end if;
  select r.* into v_room from public.dream_clash_rooms r
  where r.mode=p_mode and r.status='waiting' and r.created_by<>v_user
    and not exists(select 1 from public.dream_clash_players p where p.room_id=r.id and p.user_id=v_user)
  order by r.created_at limit 1 for update skip locked;
  if not found then
    insert into public.dream_clash_rooms(mode,created_by) values(p_mode,v_user) returning * into v_room;
    insert into public.dream_clash_players(room_id,user_id,side) values(v_room.id,v_user,'alpha');
    return jsonb_build_object('ok',true,'room_id',v_room.id,'side','alpha','created',true,'status','waiting');
  end if;
  select count(*),count(*) filter(where side='alpha'),count(*) filter(where side='beta')
    into v_count,v_alpha_count,v_beta_count from public.dream_clash_players where room_id=v_room.id;
  v_max:=case p_mode when '1v1' then 2 when '2vcpu' then 2 when '2v1' then 3 else 4 end;
  if v_count>=v_max then raise exception 'ROOM_FULL'; end if;
  v_side:=case when p_mode='1v1' then case when v_alpha_count=0 then 'alpha' else 'beta' end
    when p_mode='2vcpu' then 'alpha' when v_alpha_count<2 then 'alpha' else 'beta' end;
  insert into public.dream_clash_players(room_id,user_id,side) values(v_room.id,v_user,v_side);
  if v_count+1=v_max then update public.dream_clash_rooms set status='team_selection',updated_at=now() where id=v_room.id; end if;
  return jsonb_build_object('ok',true,'room_id',v_room.id,'side',v_side,'created',false,
    'status',case when v_count+1=v_max then 'team_selection' else 'waiting' end);
end;
$function$;

create or replace function public.dream_clash_join_room(p_room_code text)
returns jsonb language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
declare v_user uuid:=auth.uid(); v_room public.dream_clash_rooms;
  v_count integer; v_alpha_count integer; v_beta_count integer; v_side text; v_max integer;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_room from public.dream_clash_rooms where room_code=upper(trim(p_room_code)) for update;
  if not found then raise exception 'ROOM_NOT_FOUND'; end if;
  if exists(select 1 from public.dream_clash_players where room_id=v_room.id and user_id=v_user) then
    return jsonb_build_object('ok',true,'room_id',v_room.id,
      'side',(select side from public.dream_clash_players where room_id=v_room.id and user_id=v_user),'resumed',true);
  end if;
  if v_room.status<>'waiting' then raise exception 'ROOM_NOT_FOUND_OR_STARTED'; end if;
  select count(*),count(*) filter(where side='alpha'),count(*) filter(where side='beta')
    into v_count,v_alpha_count,v_beta_count from public.dream_clash_players where room_id=v_room.id;
  v_max:=case v_room.mode when '1vcpu' then 1 when '1v1' then 2 when '2vcpu' then 2 when '2v1' then 3 else 4 end;
  if v_count>=v_max then raise exception 'ROOM_FULL'; end if;
  v_side:=case when v_room.mode='1v1' then case when v_alpha_count=0 then 'alpha' else 'beta' end
    when v_room.mode='2vcpu' then 'alpha' when v_alpha_count<2 then 'alpha' else 'beta' end;
  insert into public.dream_clash_players(room_id,user_id,side) values(v_room.id,v_user,v_side);
  if v_count+1=v_max then update public.dream_clash_rooms set status='team_selection',updated_at=now() where id=v_room.id; end if;
  return jsonb_build_object('ok',true,'room_id',v_room.id,'side',v_side,'resumed',false);
end;
$function$;

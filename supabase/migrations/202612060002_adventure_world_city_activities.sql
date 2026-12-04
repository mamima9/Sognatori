-- One authored challenge for each of the fourteen cities.
-- Correct answers are checked by the database and rewards are idempotent per city/session.
create or replace function public.adventure_world_claim_city_activity(
  p_session_id uuid, p_city_id text, p_answer_index integer
) returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  v_user uuid:=auth.uid();
  v_status text;
  v_world_state jsonb;
  v_progression jsonb;
  v_claims jsonb;
  v_expected integer;
  v_marks integer:=0;
  v_revision integer:=0;
  v_next_state jsonb;
  v_activity_id text;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_city_id is null or p_city_id not in (
    'lumequieto','demone','robot','natura','nuvola','umano','luce',
    'dolce','marino','orso','mago','salato','arabnite','amargenta'
  ) then raise exception 'INVALID_CITY_ACTIVITY';
  end if;
  if p_answer_index is null or p_answer_index not between 0 and 2 then raise exception 'INVALID_CITY_ACTIVITY_ANSWER'; end if;
  v_expected:=case p_city_id
    when 'lumequieto' then 1 when 'demone' then 0 when 'robot' then 2
    when 'natura' then 0 when 'nuvola' then 1 when 'umano' then 2
    when 'luce' then 0 when 'dolce' then 1 when 'marino' then 2
    when 'orso' then 0 when 'mago' then 1 when 'salato' then 2
    when 'arabnite' then 0 when 'amargenta' then 1
  end;
  v_activity_id:=case p_city_id
    when 'lumequieto' then 'lantern-keeper' when 'demone' then 'first-spark'
    when 'robot' then 'prime-core' when 'natura' then 'great-seed'
    when 'nuvola' then 'great-wind-bell' when 'umano' then 'possibility-theatre'
    when 'luce' then 'dawn-obelisk' when 'dolce' then 'sugar-heart'
    when 'marino' then 'tide-fountain' when 'orso' then 'claw-monument'
    when 'mago' then 'ether-gate' when 'salato' then 'salt-cathedral'
    when 'arabnite' then 'jar-gallery' when 'amargenta' then 'coffee-roastery'
  end;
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
  v_claims:=coalesce(v_progression->'city_activity_claims','{}'::jsonb);
  if jsonb_typeof(v_claims) is distinct from 'object' then raise exception 'INVALID_CITY_ACTIVITY_CLAIMS'; end if;
  if v_claims ? p_city_id then
    return jsonb_build_object('ok',true,'correct',true,'already_claimed',true,'city_id',p_city_id,'activity_id',v_activity_id,'marks',coalesce((v_progression->>'city_activity_marks')::integer,0));
  end if;
  if p_answer_index<>v_expected then
    return jsonb_build_object('ok',true,'correct',false,'already_claimed',false,'city_id',p_city_id);
  end if;
  if coalesce(v_progression->>'city_activity_marks','')='' then v_marks:=0;
  elsif v_progression->>'city_activity_marks' !~ '^[0-9]{1,6}$' then raise exception 'INVALID_CITY_ACTIVITY_MARKS';
  else v_marks:=(v_progression->>'city_activity_marks')::integer; end if;
  if v_marks>=999999 then raise exception 'CITY_ACTIVITY_MARK_CAP_REACHED'; end if;
  v_claims:=jsonb_set(v_claims,array[p_city_id],jsonb_build_object('activity_id',v_activity_id,'claimed_at',clock_timestamp(),'answer_index',p_answer_index),true);
  v_progression:=jsonb_set(v_progression,'{city_activity_claims}',v_claims,true);
  v_progression:=jsonb_set(v_progression,'{city_activity_marks}',to_jsonb(v_marks+1),true);
  if coalesce(v_world_state->>'revision','')~'^[0-9]{1,9}$' then v_revision:=(v_world_state->>'revision')::integer; end if;
  v_next_state:=jsonb_set(v_world_state,'{progression}',v_progression,true);
  v_next_state:=jsonb_set(v_next_state,'{revision}',to_jsonb(v_revision+1),true);
  update public.adventure_world_sessions set world_state=v_next_state,updated_at=clock_timestamp() where id=p_session_id;
  return jsonb_build_object('ok',true,'correct',true,'already_claimed',false,'city_id',p_city_id,'activity_id',v_activity_id,'marks',v_marks+1,'world_state',v_next_state);
end;
$$;
revoke all on function public.adventure_world_claim_city_activity(uuid,text,integer) from public,anon;
grant execute on function public.adventure_world_claim_city_activity(uuid,text,integer) to authenticated;

notify pgrst, 'reload schema';

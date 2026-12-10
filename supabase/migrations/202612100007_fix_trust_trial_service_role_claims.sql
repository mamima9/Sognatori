-- Accept the service role from both modern JWT claims and the legacy PostgREST setting.
-- Keep the authorization check in place; do not grant these internal RPCs to clients.
do $$
declare
  v_oid oid;
  v_definition text;
  v_old text := 'coalesce(current_setting(''request.jwt.claim.role'', true), '''') <> ''service_role''';
  v_new text := $guard$
    coalesce(
      nullif(auth.jwt() ->> 'role', ''),
      nullif(current_setting('request.jwt.claim.role', true), ''),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
    ) <> 'service_role'
  $guard$;
  v_updated integer := 0;
begin
  for v_oid in
    select p.oid
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'adventure_trust_trial_start_battle_internal',
        'adventure_trust_trial_claim_resolution_internal',
        'adventure_trust_trial_commit_resolution_internal',
        'adventure_trust_trial_release_resolution_internal'
      )
  loop
    v_definition := pg_get_functiondef(v_oid);
    if position(v_old in v_definition) = 0 then
      raise exception 'Expected service-role guard not found in function %', v_oid::regprocedure;
    end if;
    v_definition := replace(v_definition, v_old, v_new);
    execute v_definition;
    v_updated := v_updated + 1;
  end loop;

  if v_updated <> 4 then
    raise exception 'Expected to update 4 trust-trial internal functions, updated %', v_updated;
  end if;
end;
$$;

notify pgrst, 'reload schema';

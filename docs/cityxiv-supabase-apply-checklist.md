# City XIV multiplayer — Supabase migration checklist

**Do not enable online co-op until all migrations below have been applied successfully and the runtime test matrix has been completed.** This checklist does not replace a backup or rollback plan.

## Before you start
- Confirm you are in the intended Supabase project (check its project URL/ID).
- Take a database backup/snapshot and record the current schema/migration history.
- Apply these files one at a time in the Supabase SQL Editor. Open the exact file on GitHub, use its Raw view, copy the complete file, paste into a new SQL Editor query, and click Run.
- Wait for a successful result before moving to the next file. If a migration fails, stop: inspect the error and schema state; do not skip it, continue to later migrations, or delete migration-history records.

## Required order

1. `supabase/migrations/202611270001_cityxiv_online_coop.sql` — base rooms, players, RPCs and RLS.
2. `supabase/migrations/202611280001_cityxiv_advance_host_handoff.sql`
3. `supabase/migrations/202611280002_cityxiv_ping_phase_reconcile.sql`
4. `supabase/migrations/202611280003_cityxiv_waiting_room_cleanup.sql`
5. `supabase/migrations/202611280004_cityxiv_leave_host_handoff.sql`
6. `supabase/migrations/202611280005_cityxiv_position_rate_limit.sql`
7. `supabase/migrations/202611280006_cityxiv_recruit_consensus.sql`
8. `supabase/migrations/202611280007_cityxiv_wall_clock_freshness.sql`
9. `supabase/migrations/202611280008_cityxiv_preserve_roster_cleanup_wallclock.sql`

Migrations 006–008 are incremental and are required by this release candidate. **008 must be applied after 007**; it restores roster/phase/host-cleanup logic that 007's replacements otherwise regress.

## After applying — not yet proof of multiplayer functionality
- Run `supabase/tests/cityxiv_multiplayer_release_checks.sql` in the SQL Editor. It is read-only and checks the required tables, RLS/member policies, client write ACLs, RPC existence/execute grants/SECURITY DEFINER, position throttle column, and Realtime publication. It must complete without an exception; this is a catalog/ACL check only.
- Confirm the RPCs/tables and RLS/grants match the reviewed migration stack.
- Use two separate authenticated accounts/devices to test create/join, ready/start, position/avatar sync, three actions, phase resolution, shared rewards, leave/host handoff, reconnect and recruitment vote.
- Repeat the core flow with five players; test stale members and reconnect before/after phase transitions.
- Verify backup/rollback recovery procedures before enabling online co-op for users.

Static source review and a READY frontend preview are not PostgreSQL execution or end-to-end multiplayer testing.

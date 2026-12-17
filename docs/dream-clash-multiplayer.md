# Dream Clash multiplayer

Dream Clash is an independent online battle mode. It does not read or write Adventure Trust Trial rooms, sessions, rewards, or progression.

## Supported formats

- **Solo vs CPU**: one human player selects four Sognatori; two are active and two are reserves. This is a private solo session, not public matchmaking.
- **Co-op vs CPU**: two human players on Alpha, two Sognatori each; the CPU controls Beta.
- **2 vs 1**: two human players on Alpha (two Sognatori each) against one human player on Beta (four Sognatori).
- **2 vs 2**: two human players on each side; each player selects two Sognatori.

Each side confirms two starters. In a two-player side, each player chooses one starter; in a one-player side, that player chooses both. The remaining Sognatori are reserves.

## Deploy

The frontend is served by Vercel from the `feature/dream-clash` branch. The database and Edge Function are separate Supabase deployments.

1. From the linked project root, run `npx supabase db push`. This applies pending migrations, including `202612170002_dream_clash_multiplayer.sql`; migrations already recorded as applied are not rerun. Alternatively, apply that one SQL file in the Supabase SQL Editor.
2. Deploy the Edge Function:
   ```bash
   npx supabase functions deploy dream-clash-engine
   ```
3. Confirm the Edge Function has access to `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
4. Wait for the Vercel preview to report Ready, then test with separate authenticated accounts.

## Battle authority and lifecycle

- Room creation, public matchmaking, private-code joining, team ownership, starter ownership, action validation, and forfeits are enforced by authenticated PostgreSQL RPCs.
- RLS permits members to read only their room and roster.
- Battle state is created and resolved by the `dream-clash-engine` Edge Function using the existing Sognatori battle engine.
- Turn resolution uses a room lock and revision compare-and-swap. Both human sides must submit every living active actor's action before a PvP turn resolves. CPU mode generates the opposing actions on the server.
- Both human teams choose KO replacements manually. The CPU refills its own field automatically.
- The client polls room state and reattaches to the saved room after a page reload.

## Validation

The `tests/dream-clash-multiplayer.test.js` regression suite checks that the new backend remains separate from Trust Trial and that the required modes, ownership checks, and battle lifecycle are present. Full integration testing still requires the migration and Edge Function to be deployed to Supabase.

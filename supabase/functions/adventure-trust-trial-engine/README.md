# Prova di Fiducia Multiplayer — motore condiviso

Il resolver vive in questa Edge Function e usa direttamente il motore ufficiale in `src/lib/battleEngine.js`.

## Attivazione su Supabase

1. Applica la migration `supabase/migrations/202612100003_adventure_trust_trial_shared_battle_engine.sql` nel SQL Editor del progetto Supabase.
2. Dalla root del repository, con Supabase CLI collegata al progetto corretto, esegui:
   `supabase functions deploy adventure-trust-trial-engine`
3. Verifica che la funzione abbia accesso alle variabili standard `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`. Supabase le rende disponibili alle Edge Functions del progetto.
4. Verifica che la funzione sia pubblicata prima di provare la Prova di Fiducia.

La lobby richiama automaticamente la funzione quando la squadra è pronta. Ogni mossa viene prima validata da una RPC autenticata; il resolver acquisisce un lock server-side, calcola il turno usando `battleEngine.js`, salva lo snapshot condiviso e assegna la ricompensa una sola volta dopo la vittoria.

## Struttura della battaglia

- Quattro Sognatori alleati contro quattro custodi generati dal roster ufficiale della fazione del distretto.
- Tutti e quattro i Sognatori alleati e tutti e quattro i custodi sono in campo: ogni partecipante controlla nello stesso turno i propri personaggi assegnati.
- Ogni giocatore può inviare mosse solo per i Sognatori che ha selezionato.
- Attacchi, protezione, sostituzioni, abilità, IA, HP e cronaca sono risolti sul server.
- Lo snapshot è condiviso dalla stanza; i client lo leggono dalla stessa riga Supabase.
- La vittoria chiama la RPC transazionale già usata per completare il dungeon e marcare la ricompensa come riscossa.

La pubblicazione del frontend Vercel non distribuisce automaticamente questa Edge Function: il deploy Supabase è un passaggio separato.

# Avventura 3D — piano operativo in 14 fasi

Questo registro riunisce i requisiti già concordati per completare l'Avventura 3D nelle 14 città. Gli stati descrivono il codice presente su `main`, non certificano l'applicazione delle migration sul database remoto né il collaudo manuale su dispositivi.

## Vincoli non negoziabili

- 14 città: Braciombra, Ferrovia, Verdelume, Altacielo, Crocevia, Auroria, Zuccherìa, Marequieto, Zannaforte, Arcania, Salmastra, Lumequieto, Arabnite e Amargenta.
- Viaggio condiviso da 1 a 5 giocatori e trasferimento sincronizzato dell'intero gruppo.
- Movimento libero nell'esplorazione; combattimenti a turni soltanto contro capi fazione e Sognatori nemici.
- Le sette abilità già attive restano il perimetro di implementazione: Scavo (Talpitrippa), Pesca (Ripple), Arrampicata (Moci-Moci), Volo (Piocino), Scatto delle Dune (Cervio), Sparo di caramelle (Gunvallo), Pattinata (Rullino). Non anticipare le altre 57.
- Nessuna perdita di profili, carte, inventari, sessioni o progressi esistenti.
- Joystick analogico e telecamera libera con movimento relativo alla visuale in città, case, negozi, dungeon e ambienti interni.

## Le 14 fasi

| # | Fase | Stato rilevato |
|---|---|---|
| 1 | Catalogo canonico delle 14 città, biomi, spawn e viaggio condiviso | Implementato nel client; verifica database remota da fare |
| 2 | Architettura 3D, landmark e quattro luoghi speciali per città | Presente nel renderer; da completare con attività giocabili città per città |
| 3 | Sei residenti per città, dialoghi univoci e identità narrative | 84 residenti con battute univoche e 64 Sognatori con dialoghi individuali; pannello incontri collegato e test di copertura superati |
| 4 | Case, librerie, interni e controlli coerenti | Joystick/camera negli interni e dialoghi/libri personalizzati implementati; negozi e dungeon da allineare |
| 5 | Incarichi e missioni originali per ogni città | Incarichi residenti univoci e tre nodi di raccolta previsti per tutte le 14 città; RPC condivisa estesa ai tre materiali speciali, test automatici superati, applicazione remota da verificare |
| 6 | Esplorazione, risorse, segreti e scrigni persistenti | Materiali e scrigni condivisi previsti in tutte le 14 città; le vene nascoste restano nelle 11 città di fazione; test scrigni superati, segreti specifici delle tre città speciali da completare |
| 7 | Habitat e incontri con Sognatori selvatici | Dialoghi individuali e prove di legame ora definite per tutti i 64 Sognatori; verifica della distribuzione degli habitat e degli incontri in tutte le aree ancora da fare |
| 8 | 64 modelli 3D dei Sognatori, con anatomia, rig e animazioni | Prima implementazione funzionale presente: 64 profili individuali, anatomie procedurali con mesh skinnate, skeleton nominati, accessori distintivi e animazioni idle/walk/blink/secondarie. Restano da rifinire silhouette e materiali per singolo personaggio, animazioni authored/GLB e verifica visiva in runtime |
| 9 | Movimento, animazioni, telecamera e sette abilità attive | Sette abilità e controlli esterni/interni presenti; uniformare e collaudare tutti gli ambienti |
| 10 | Combattimenti, capi fazione e boss cooperativi | 11 capi fazione legacy, tre boss narrativi di Lumequieto e 13 guardiani dungeon cittadini instradati nell'Arcade; ricompense condivise e idempotenti per tutti i boss dungeon; playtest multi-client reale ancora da fare |
| 11 | Dungeon, enigmi, porte e progressione tra capitoli | Catena Lumequieto collegata: indizi/esplorazione, Custode delle Radici, Sentinella dell'Archivio, gate server-side e Sigillo Vivente con seconda fase al 50%; aggiunti 13 guardiani dungeon unici, uno per ciascuna altra città, con arene 3D dedicate, incontri cooperativi, seconda fase e ricompense persistenti. Restano da costruire percorsi interni, enigmi, porte e stanze specifici per ciascuno dei 13 dungeon |
| 12 | Minigiochi, negozi, economia, ricompense e carte | Prova interattiva unica per tutte le 14 città, con risposta verificata dalla RPC e un Sigillo condiviso per città; build e regressioni superate; restano da completare gli altri minigiochi, negozi ed economie locali |
| 13 | Cooperativa 1–5 giocatori, sincronizzazione e Modalità Infame | Sessioni condivise 1–5 e viaggio sincronizzato presenti; selettore host Normale/Infame persistito, nemici con +25% HP, +2 ATT/DIF e +1 VEL; build e regressioni superate, playtest multi-client reale ancora da fare |
| 14 | SQL, test di regressione, sicurezza dati, mobile e deploy | Migration di riconciliazione per 14 città, boss Lumequieto, prove cittadine, modalità Infame e ricompense dei 13 dungeon; GitHub Actions run 47449785232 sul commit fc6afede superata; applicazione remota Supabase e test reali ancora da verificare |

## Dialoghi: criterio di accettazione

Ogni residente deve avere nome e battuta scritta appositamente. I 64 Sognatori devono avere una battuta propria mostrata nel loro incontro selvatico. Ogni casa deve avere un libro con titolo e testo identificabili per città, abitante e numero della casa. Anche luoghi speciali, mercanti, scrigni, habitat e personaggi incontrati devono mantenere la propria battuta specifica; non usare fallback narrativi generici quando esiste un contenuto canonico.

## Regola per le migration

Non eseguire SQL alla cieca e non cancellare righe di progressione. Le migration `202612050001_reconcile_adventure_world_progression.sql`, `202612060001_adventure_world_lumequieto_bosses.sql` e `202612060002_adventure_world_city_activities.sql` e `202612060003_adventure_world_difficulty.sql` estendono RPC e JSONB di sessione senza cancellare i dati esistenti; vanno applicate solo dopo aver verificato lo stato reale delle migration sul progetto Supabase.


## Aggiornamento fase 8 — 5 dicembre 2026

Il branch `main` ora include `adventureSognatoreRig.js`: i 64 elementi del roster ricevono profili deterministici, corpi procedurali differenziati per tipo, skeleton con ossa nominate, dieci mesh skinnate per busto/collo/arti, accessori dedicati e animazione di camminata, idle, blink e dettagli secondari. `Lumequieto3D.jsx` usa questi rig per Sognatori selvatici, avatar locale e avatar remoti.

Intervento di questo passaggio: il rig del giocatore ora riceve lo stato reale di movimento/salto invece di essere forzato sempre in idle; la direzione è ereditata dal transform dell'avatar per evitare doppie rotazioni. Aggiunti canali secondari per proboscide, artigli, gemma, germoglio, antenna, cappello e creste. Test automatici aggiunti per queste regressioni.

**Limiti:** i modelli sono generati proceduralmente in Three.js a runtime, non sono 64 asset artistici GLB/FBX rifiniti. La prima passata di rig e animazioni è implementata, ma la qualità estetica va ancora verificata con screenshot/playtest e le animazioni non sono ancora clip authored indipendenti per ogni Sognatore. Non dichiarare conclusa l'intera fase 8 fino alla verifica visiva e al completamento artistico.

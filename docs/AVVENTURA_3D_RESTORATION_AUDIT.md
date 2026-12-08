# Avventura 3D — registro di ripristino dei contenuti originali

Questo registro distingue ciò che è presente nel codice da ciò che è stato verificato come comportamento completo. Una città con landmark e quattro punti d'interesse **non** è considerata una città storicamente ripristinata: interni, quest, dungeon, minigiochi e interazioni devono essere verificati separatamente.

## Legenda

- **PRESENTE / testato**: il sistema o i dati sono nel branch `main` e hanno una regressione automatizzata.
- **PARZIALE**: esistono dati o una prima integrazione, ma manca una verifica funzionale completa o parte del contenuto storico.
- **DA AUDITARE**: non è stata ancora completata la comparazione con il vecchio Avventura.
- **DA IMPLEMENTARE**: il sistema non è ancora stato portato nella nuova Avventura 3D.

## Registro città per città

| Destinazione | Landmark e 4 special | Residenti/dialoghi | Incarico residente | Risorse/vena | Interni | Dungeon/enigmi | Minigiochi/economia | Musica |
|---|---|---|---|---|---|---|---|---|
| Braciombra | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Ferrovia | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Verdelume | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Altacielo | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Crocevia | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Auroria | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Zuccherìa | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Marequieto | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Zannaforte | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Arcania | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Salmastra | PRESENTE / testato | PRESENTE / testato | PARZIALE | PARZIALE | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE |
| Amargenta | PRESENTE / testato | PRESENTE / testato | N/A — accesso speciale | DA AUDITARE | PARZIALE | DA AUDITARE | PARZIALE | DA AUDITARE |
| Arabnite | PRESENTE / testato | PRESENTE / testato | N/A — accesso speciale | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE — bazar/barattoli | DA AUDITARE |

## Sistemi trasversali

| Sistema | Stato | Criterio per dichiararlo completo |
|---|---|---|
| Catalogo di 13 destinazioni e landmark 3D distinti | PRESENTE / testato | ID, landmark e quattro special per città coperti dai test; non equivale al ripristino estetico completo |
| 11 incarichi residenti | PARZIALE | Test unitari sui dati e progressione; verificare ancora flusso autenticato, dialoghi in scena, consegna e persistenza condivisa end-to-end |
| Nodi risorsa e field kit condivisi | PARZIALE | RPC server-authoritative e nodi definiti; migrazioni da applicare/verificare sul progetto Supabase e test multiutente reale ancora da fare |
| 44 vene nascoste / 4 zone / 33 indizi | PARZIALE | Dati e RPC presenti; migrazione remota e comportamento multiutente non confermati |
| Scrigni di fazione (11) | PARZIALE | RPC idempotente presente; migrazione remota e prova multiutente non confermate |
| Boss e ricompense carte Default | PARZIALE | Non dichiarare completo finché la migrazione premi non è applicata e la ricompensa idempotente non è verificata |
| NPC, dialoghi e quest legacy | PARZIALE | Cataloghi residenti esistenti; confronto completo con ogni sorgente/asset del vecchio Avventura ancora aperto |
| Interni, dungeon, puzzle, minigiochi e negozi | DA AUDITARE | Inventario storico per città, porting e test di ogni interazione |
| 64 Sognatori giocabili e abilità di campo | DA AUDITARE | Ogni personaggio deve avere un comportamento utilizzabile, feedback e test; le sole animazioni/toast non bastano |
| Boss cooperativi | DA IMPLEMENTARE / DA VERIFICARE | Scontro Arcade sincronizzato, stato/reward condivisi, disconnessioni e idempotenza |
| Modalità Infame | DA IMPLEMENTARE | Ogni campagna esegue il sorteggio; 50% di probabilità di assegnare un solo traditore segreto, deciso e custodito dal server |
| Restrizioni Amargenta e Arabnite | DA VERIFICARE | Conservare esattamente i controlli d'accesso esistenti; nessun allargamento accidentale |

## Prossime verifiche

1. Confrontare i 14 cataloghi della nuova scena con i dati, i componenti e gli asset del vecchio Avventura, registrando per ogni città gli elementi mancanti.
2. Verificare su Supabase le migrazioni additive già presenti prima di richiederne altre; non presumere che siano state applicate.
3. Chiudere il ciclo degli incarichi residenti e dei nodi risorsa in sessione condivisa, inclusi accettazione, raccolta, consegna, crafting e riconnessione.
4. Portare un dungeon/puzzle/minigioco storico alla volta, con stato persistente e test.
5. Audit completo del roster e delle abilità di campo dei 64 Sognatori.
6. Implementare boss cooperativi e Modalità Infame senza toccare inventari, carte, album o supply.

## Salvaguardie

- Non unire la draft PR #62: estrarre soltanto dati e logica compatibili, senza ripristinare assunzioni esplorative a turni.
- Non cancellare o resettare profili, progressi, carte, album, seriali, economia o sessioni.
- Non dichiarare una migrazione applicata senza conferma dal database.
- Un commit su `main` non equivale a un deploy Production READY; controllare separatamente Vercel.
- Nessun playtest browser, dispositivo o multiplayer va dichiarato se non è stato effettivamente eseguito.


## Recupero del dungeon narrativo storico di Lumequieto — audit 3 dicembre 2026

Il confronto diretto con `src/pages/CooperativeCity14.jsx` ha identificato una catena storica di quattro capitoli che non va confusa con la semplice presenza di quattro scene nel renderer:

1. **Piazza delle Lanterne**: esplorazione, due indizi NPC, almeno una stanza/area esplorata e attivazione del portale runico.
2. **Bosco dei Sussurri**: esplorazione, due indizi, sconfitta del Custode delle Radici e attivazione del portale. Il tesoro del bosco, dopo la sconfitta del guardiano, assegna 20 monete, una Pozione del Bosco e 4 HP a ogni componente.
3. **Archivio Sommerso**: due indizi, esplorazione dell'archivio, sconfitta della Sentinella e attivazione del portale.
4. **Sala del Sigillo**: arena finale contro il Sigillo Vivente, con seconda fase al 50% degli HP; vittoria con Reliquia di Lumequieto, 100 monete e 100 XP.

Nel renderer 3D esistono geometrie, NPC, casse e portali per Bosco, Archivio e Sala del Sigillo. La route unificata ora legge lo stage da `world_state.progression.lumequieto_dungeon.stage` e i portali dei primi tre capitoli richiedono una transizione sequenziale salvata dal server. Questo collega la navigazione condivisa dei capitoli, ma non equivale ancora alla catena completa: gate condizionati da indizi/esplorazione, incontri, tesoro con ricompense e progressione finale restano da portare.

| Contenuto storico Lumequieto | Stato 3D |
|---|---|
| Quattro ambienti/capitoli riconoscibili | PARZIALE — scene e geometrie presenti, non prova di progressione collegata |
| Navigazione sequenziale e stage condiviso dei portali | PARZIALE — RPC server e regressione client presenti; migrazione remota da applicare |
| Requisiti Piazza → Bosco | PARZIALE — indizi dei due residenti e zona esplorata verificati dal server |
| Requisiti Bosco → Archivio | PARZIALE — cartografa e zona esplorata ora richiesti dal nuovo RPC; migrazione non ancora confermata sul database remoto |
| Requisiti Archivio → Sala del Sigillo | PARZIALE — archivista e zona esplorata ora richiesti dal nuovo RPC; migrazione non ancora confermata sul database remoto |
| Custode delle Radici e Sentinella dell'Archivio come incontri di capitolo | DA IMPLEMENTARE / DA VERIFICARE |
| Tesoro del Bosco con ricompense originali | DA IMPLEMENTARE |
| Sigillo Vivente con seconda fase e ricompense finali | DA IMPLEMENTARE / DA VERIFICARE |

Questa catena diventa il primo riferimento di porting dungeon: conservare i requisiti e le ricompense authored, ma tradurre le vecchie azioni a turni in interazioni real-time e stato condiviso di sessione. Non riattivare il vecchio reset locale né usare il suo inventario locale come fonte autorevole multiplayer.

## Copertura abilità di campo del roster — verifica 3 dicembre 2026

- Il roster canonico contiene 64 Sognatori; il catalogo delle abilità di campo in `src/lib/adventureWorldAbilities.js` ne implementa esplicitamente 7: Talpitrippa, Ripple, Moci-Moci, Piocino, Cervio, Gunvallo e Rullino.
- Restano 57 personaggi senza un'abilità di campo verificata nel nuovo mondo. Non assegnare comportamenti inventati: recuperare prima le abilità authored dal vecchio sistema e dalle schede ufficiali, poi portarle una alla volta con feedback e test.
- Aggiunta regressione che blocca la copertura del roster a 64 personaggi e rende esplicito il conteggio 7 implementati / 57 da auditare. Questo conteggio non dichiara completato il sistema abilità.
- La conversione artwork→mesh usa una sagoma alpha ripulita dal fondale connesso ai bordi, tracciata e estrusa con materiale laterale e artwork pixel-art su entrambe le facce. I profili sono 32×40 su mobile e 48×60 su desktop; profondità 0,18/0,22. Non genera più cubi voxel neri, ma resta una silhouette 2.5D: non è ancora un modello anatomico con arti/accessori separati e rig individuale.
- GitHub Actions run #744 sul commit `cd1d76b` ha concluso con esito **success**; il run #743 sul commit precedente era fallito. Il risultato positivo conferma la pipeline automatica per quel commit, non sostituisce test visivi su dispositivo o multiplayer autenticato.
- Il dungeon di Lumequieto resta parziale: il primo passaggio di questa sessione collega i portali a uno stage condiviso e sequenziale, ma non implementa ancora requisiti/indizi, guardiani, tesoro reale o boss finale.


## Verifica implementazione 3D e dungeon Lumequieto — 4 dicembre 2026

Questa verifica corregge la distinzione tra codice già presente su `main` e contenuto ancora non giocabile end-to-end:

- **Incarichi residenti (11 città standard): porting codice presente su main.** `residentQuests.js` contiene gli undici testi authored, normalizzazione, accettazione una tantum, progressione 3/3, completamento, 33 nodi (3 per città) e regola premio kit/materiali. `UnifiedAvventura3D.jsx` apre il dialogo dal residente, invoca `worldSession.updateProgression`, raccoglie i nodi e aggiorna HUD e stato dalla sessione condivisa. `adventureWorldSession.js` valida le azioni e chiama `adventure_world_apply_progression`. Le migrazioni additive 004 e 005 implementano il controllo membership, il lock della sessione e lo stato JSONB condiviso. **Non dichiarare il flusso remoto verificato:** l'applicazione delle migrazioni sul progetto Supabase e un playtest multiutente autenticato non sono stati confermati in questa verifica.
- **PR #62 resta Draft e non è stata unita.** Il codice riutilizzabile delle quest è già stato adattato/portato su main; non serve importare nuovamente i medesimi dati né copiare la vecchia logica locale a turni.
- **Lumequieto — navigazione capitoli parzialmente collegata.** `Lumequieto3D.jsx` emette il target sequenziale dei portali; `UnifiedAvventura3D.jsx` legge lo stage dal JSONB della sessione e gestisce l'evento; `adventureWorldSession.js` invoca una nuova RPC. La migrazione `202612040001_adventure_world_lumequieto_chapters.sql` valida membership, sessione attiva, città e transizione adiacente, quindi persiste lo stage per tutta la squadra. La migrazione è nel repository ma non è stata applicata/verificata sul database remoto.
- **Boss e tesori di Lumequieto non sono ancora ricompense reali.** Il bosco e l'archivio aggiungono NPC e scrigni con testo, ma non viene emesso un evento di incontro per Custode delle Radici, Sentinella dell'Archivio o Sigillo Vivente. Gli scrigni di queste scene non includono il `cityId` richiesto dal gestore `treasure` della route, quindi non arrivano al claim RPC dei tesori di fazione. La seconda fase del Sigillo e le ricompense storiche (Pozione del Bosco, monete, cura, Reliquia, XP) non risultano collegate a uno stato condiviso.
- **Sequenza consigliata per il porting:** prima introdurre stato dungeon server-authoritative per sessione e transizioni con gate validati; poi collegare indizi/esplorazione, incontri Arcade dei due guardiani e boss finale a due fasi; infine collegare tesoro e premi idempotenti. Ogni fase deve avere test SQL/RPC e regressioni UI; non sbloccare i portali solo per presenza scenica e non riusare i claim RPC delle casse di fazione per premi di Lumequieto.

La distinzione tra “scene renderizzate” e “dungeon giocabile” resta obbligatoria nel checklist: al 4 dicembre il dungeon Lumequieto è **PARZIALE**, mentre gli incarichi residenti sono **portati nel codice ma non verificati sul database remoto/multiplayer reale**.


## Avanzamento portali Lumequieto — 4 dicembre 2026

- **Implementato nel codice:** i portali dei capitoli 0, 1 e 2 emettono il capitolo successivo; il client invia stage atteso e destinazione; la RPC blocca salti, regressioni, utenti non membri, sessioni non attive e sessioni fuori da Lumequieto. La transizione aggiorna soltanto `world_state.progression.lumequieto_dungeon.stage` e la revisione della sessione, senza toccare carte, inventari o salvataggi legacy.
- **Regressioni:** aggiunti test per la validazione sequenziale del client e aggiornato il test storico che prima si aspettava erroneamente `stage={0}`. La prima esecuzione CI sul commit di test ha trovato due asserzioni obsolete/asincrone; sono state corrette in commit successivi. Il nuovo esito CI deve ancora essere confermato.
- **Limite dichiarato:** questa fase collega solo la navigazione sequenziale. Non sblocca i portali in base a puzzle o boss, non attiva ancora gli incontri dei due guardiani o del Sigillo Vivente e non assegna il tesoro del Bosco/Archivio. La migrazione deve essere applicata prima di usare questa funzione su sessioni remote.


## Requisiti authored Lumequieto recuperati dal legacy — 4 dicembre 2026

La rilettura di `CooperativeCity14.jsx` conferma che il portale non era un semplice passaggio sequenziale. I gate originali richiedevano:

- **Piazza:** almeno una zona esplorata, il flag dell'indizio iniziale, due indizi/parlate nel capitolo e il portale attivato.
- **Bosco:** esplorazione della radura, due indizi, Custode delle Radici sconfitto e portale attivato. Solo dopo il combattimento lo scrigno assegna +20 monete, una Pozione del Bosco e +4 HP a ciascun membro della squadra.
- **Archivio:** esplorazione delle rovine, due indizi, Sentinella dell'Archivio sconfitta e portale attivato. La cassa assegna +30 monete, Frammento delle Rune e Pozione del Bosco.
- **Sala del Sigillo:** Sigillo Vivente; la fase due si attiva quando gli HP del boss scendono al 50%. La vittoria assegna +100 monete, 100 XP squadra e Reliquia di Lumequieto.

Il legacy generava inoltre i due guardiani con HP dipendenti dal numero di partecipanti (Custode: `20 + n*5`; Sentinella: `30 + n*6`) e il Sigillo con `70 + n*15`. Il porting deve conservare una difficoltà cooperativa equivalente, non necessariamente copiare questi numeri se il sistema Arcade moderno usa un bilanciamento diverso.

**Stato:** requisiti e ricompense sono stati recuperati e fissati in regressione; nessuno di questi gate, incontri o premi è dichiarato portato nel nuovo mondo finché non è persistito e verificato via RPC. Gli scrigni legacy non devono essere instradati al claim generico delle casse di fazione: hanno identità, prerequisiti e premi differenti.


## Verifica CI dell'audit Lumequieto — 4 dicembre 2026, 07:12 CET

- Il commit `965b1d8489ab14b60843a1b9d63fe3fa1651eb35` (recupero dei requisiti authored di gate e ricompense) è stato verificato dalla GitHub Actions **run #759** (`Validate application build`): conclusione `success`.
- Questo esito verifica il commit documentale e la pipeline associata; non dimostra che gate, boss, tesori o ricompense di Lumequieto siano già implementati nel runtime.
- La PR #66 sulla vegetazione instanziata di Lumequieto resta separata da `main`: la sua Preview READY citata nella descrizione riguarda il commit `6b28ab3`, non costituisce verifica della produzione né autorizza il merge. Restano necessari i controlli manuali desktop/mobile e con cinque giocatori descritti nella PR.
- La prossima modifica di gameplay deve partire da un audit puntuale dei componenti/props effettivi del renderer e del gestore Arcade in `main`; evitare di inventare nomi di eventi o instradare i tesori narrativi nelle RPC delle casse di fazione.


## Stato verificato CI e Production — 4 dicembre 2026, 08:40 CET

- Il commit `5e2f971f316912cd89c1e9702e908b7d9bd2b73c` è il commit verificato di `main` in questa sessione.
- GitHub Actions **Validate application build**, run **#760** (push sul commit indicato), conclusione **success**.
- Vercel deployment `dpl_C2FkfmZwpCSd26MrsKP16yJb7UV6` è **READY**, target **production**, collegato allo stesso commit e al branch `main`. Questo conferma la pubblicazione del contenuto presente a quel commit, non l'applicazione delle migrazioni Supabase né il completamento del dungeon.
- Ricontrollo del codice runtime: `adventure_world_advance_lumequieto_stage` valida membership, sessione attiva, città e passaggio adiacente, ma **non** verifica ancora indizi, esplorazione o sconfitta dei guardiani. La route può quindi avanzare sequenzialmente senza i requisiti narrativi legacy. Questo è un limite applicativo ancora aperto, non una regressione da nascondere con una modifica ai test.
- Il vecchio `CooperativeCity14.jsx` conferma che gli eventi di esplorazione generavano progressi di stanza e indizio; i dialoghi dei residenti aggiungevano indizi e 5 monete; i guardiani venivano avviati dall'esplorazione del Bosco/Archivio; i tesori erano bloccati fino alla vittoria e assegnavano premi specifici. Queste regole non vanno simulate con i vecchi state setter locali nel mondo multiplayer.
- Prossimo incremento applicativo: introdurre eventi dungeon validati e persistenti nella progressione JSONB (esplorazione per capitolo, indizi, guardiani sconfitti, tesori reclamati), quindi far controllare alla RPC di avanzamento i prerequisiti per il capitolo successivo. Gli incontri devono emettere un esito server-authoritative dal flusso Arcade; nessun client deve poter auto-dichiarare la vittoria.
- Nessuna migrazione remota è stata eseguita in questa verifica; nessun playtest browser/dispositivo/multiplayer autenticato è stato effettuato. PR #62 resta Draft e non viene unita.



## Audit runtime Lumequieto: interazioni effettivamente collegate — 4 dicembre 2026, 09:34 CET

Verifica puntuale dei file attualmente presenti su `main` (`src/components/Lumequieto3D.jsx`, `src/pages/UnifiedAvventura3D.jsx`, `src/lib/adventureWorldSession.js`, `AdventureCampaign.jsx`):

- **Portali:** `addGate` crea un'interazione `portal` con `targetStage`; la route chiama `advanceLumequietoStage`. La RPC controlla membership, sessione attiva, città e transizione adiacente, ma non controlla indizi, esplorazione o boss sconfitti. Quindi è navigazione sequenziale condivisa, non un gate narrativo completo.
- **Bosco:** il renderer aggiunge `Cartografa del Bosco` come NPC ordinario e `forestChest` come `treasure` senza `cityId`. Non esiste un'interazione `boss` per il Custode delle Radici.
- **Archivio:** `Archivista delle Rune` è un NPC ordinario e `archiveCache` è un `treasure` senza `cityId`. Non esiste un'interazione `boss` per la Sentinella dell'Archivio.
- **Sala del Sigillo:** la scena disegna l'arena, ma non emette un incontro boss dalla scena unificata.
- **Gestore eventi:** la route instrada `boss` verso `AdventureCampaign`, il cui callback `onLeaderDefeated` assegna la carta Default di una fazione tramite `sognatore_adventure_boss_reward`. Non va riutilizzato per i tre boss narrativi: richiede un ramo dungeon separato, con ricompense e idempotenza proprie.
- **Tesori:** l'handler `treasure` della route accetta soltanto eventi con `cityId` e chiama `adventure_world_claim_city_treasure`, RPC degli scrigni di fazione. I due scrigni di Lumequieto non hanno quel campo e non devono essere forzati dentro la RPC delle fazioni.

### Sequenza tecnica corretta per il prossimo porting

1. Definire un catalogo immutabile dei tre incontri narrativi e dei due scrigni, con ID distinti dagli ID delle fazioni.
2. Aggiungere una progressione `lumequieto_dungeon` server-authoritative: esplorazione per capitolo, indizi NPC, stato incontro, boss sconfitti, tesori reclamati e fase del Sigillo.
3. Collegare l'esito vittoria del sistema Arcade a una RPC dungeon specifica. Il client non deve poter dichiarare direttamente un boss sconfitto; il server deve verificare il risultato/autorizzazione dell'incontro prima di registrarlo.
4. Far verificare alla RPC del portale i requisiti del capitolo corrente, non soltanto il numero di stage.
5. Creare RPC di claim separate per tesoro Bosco, tesoro Archivio e premio finale, ciascuna idempotente e vincolata a prerequisiti persistenti. Il premio finale deve assegnare 100 monete, 100 XP e Reliquia senza duplicazioni.
6. Aggiungere test SQL/client e regressioni per accessi fuori ordine, doppio claim, membri non autorizzati, riconnessione, fase due al 50% e conflitti concorrenti.

### PR aperte osservate durante l'audit

- PR #68 contiene ulteriori modifiche relative agli incarichi residenti e alle sei case, ma resta separata da `main`; non è stata unita durante questa verifica.
- PR #67 riguarda la raggiungibilità delle sei case e resta separata da `main`.
- PR #66 riguarda il polish scenografico e resta separata da `main`.
- PR #62 resta Draft e non va unita.

Non si presume che le modifiche contenute in una PR aperta siano presenti in Production o in `main`. Prima di ogni porting successivo confrontare il diff della PR con il branch corrente per evitare duplicazioni o sovrascritture.

**Esito:** l'audit ha confermato con riferimenti al runtime che Lumequieto resta PARZIALE. Nessun incontro, gate narrativo o tesoro storico è stato promosso a PRESENTE. Nessuna migrazione remota o prova multiplayer autenticata è stata eseguita in questa verifica.


## Incremento 4 dicembre 2026 — profondità voxel a tre strati

- `adventureSognatore3D.js` ora costruisce ogni artwork con tre piani di voxel sovrapposti in profondità (retro, nucleo e fronte), con ombreggiatura progressiva. Il fronte conserva i colori originali; nucleo e retro sono attenuati per rendere leggibile il volume da angolazioni oblique.
- Il numero di campioni resta quello del profilo qualità già previsto (28×36 mobile, 36×46 desktop); la geometria usa tre `InstancedMesh` per mantenere il rendering raggruppato anziché creare un mesh indipendente per pixel.
- Aggiunti test sulla profondità totale, sull'ordine dei piani e sul fallback per valori non validi.
- **Limite invariato:** è ancora un modello voxel estruso dall'artwork, non un rig anatomico con arti/accessori separati né un set di animazioni specifiche per ciascuno dei 64. Non segnare il roster 3D come completato.


## Porting Lumequieto — evento persistente e primo gate (4 dicembre 2026)

- Aggiunta la RPC `adventure_world_record_lumequieto_event`: zone esplorate e indizi residenti vengono registrati nel JSONB della sessione con membership, città, capitolo e allowlist verificati lato server; gli eventi duplicati non vengono aggiunti due volte.
- Il client invia gli eventi `zone` e `npc` generati dalla scena Lumequieto alla RPC e aggiorna la UI dopo il refresh della sessione.
- Il portale Piazza → Bosco ora richiede almeno una zona esplorata e i due indizi authored di Custode delle Lanterne e Guida di Lumequieto; il controllo è eseguito nella stessa RPC che avanza lo stage, sotto lock della riga sessione.
- Limite: i gate dei capitoli Bosco, Archivio e Sala del Sigillo non sono ancora completi perché incontri/indizi authored devono essere collegati alla progressione condivisa. La migrazione `202612040002_adventure_world_lumequieto_events.sql` deve essere applicata dopo `202612040001`; il comportamento remoto non è ancora verificato.


## Gate server-authoritative dei capitoli Lumequieto — 4 dicembre 2026

La migrazione additiva `202612040003_adventure_world_lumequieto_authored_gates.sql` sostituisce la funzione di avanzamento capitolo con controlli per ogni passaggio già supportato dal flusso client:

- Piazza → Bosco: almeno una zona esplorata e indizi di Custode delle Lanterne e Guida di Lumequieto.
- Bosco → Archivio: almeno uno dei marker authored del Bosco (`Bosco` o `Radura dei Sussurri`) e indizio della Cartografa.
- Archivio → Sala del Sigillo: almeno uno dei marker authored dell'Archivio (`Archivio` o `Sala delle Rune`) e indizio dell'Archivista.
- La lista delle zone esplorate è cumulativa: i gate successivi controllano marker specifici del capitolo corrente, non la sola presenza di una visita precedente.

I controlli vengono eseguiti nella RPC con lock della sessione, verifica dell'utente autenticato, appartenenza alla sessione, stato `playing`, città corretta e stage atteso. Il client non può saltare i requisiti chiamando direttamente la funzione. La migrazione non modifica profili, inventari, carte, album o supply.

**Stato:** codice e test statici pubblicati su `main`; migrazione non applicata/verificata sul progetto Supabase remoto. Il gate della Sala del Sigillo, lo scontro finale a due fasi e le ricompense finali restano da implementare. Anche il guardiano del Bosco, la Sentinella dell'Archivio e il tesoro del Bosco non sono dichiarati completati.


## Camera e controlli real-time — 4 dicembre 2026

- La telecamera third-person ora supporta orbit verticale e orizzontale: trascinamento verticale/orizzontale sul mondo, due pulsanti CAM ↑/↓ e pitch limitato per evitare inversioni.
- Il vecchio pulsante visibile **E · INTERAGISCI** è stato rimosso. Per interagire si tocca il mondo vicino a NPC/oggetti; su desktop resta disponibile il tasto E. I tocchi lontani non aprono più finestre d'azione obsolete.
- Il sistema di interazione rimane real-time: parlare con residenti, aprire scrigni e raccogliere risorse continua a passare dagli eventi già esistenti.
- La nuova mesh dei Sognatori è una sagoma estrusa dall'artwork, non un modello anatomico riggato. Il lavoro sui modelli 3D individuali rimane aperto e non va segnato come completato.

## Incremento 5 dicembre 2026 — dungeon Lumequieto collegato alla sessione condivisa

La catena narrativa di Lumequieto ha ora un primo porting giocabile nel branch `main`:

- **Piazza:** i residenti Custode delle Lanterne e Guida del Bosco usano gli ID esatti richiesti dal gate server-side; il residente incaricato della raccolta è separato dai due clue-giver. Gli NPC ordinari non vengono più inviati alla RPC come indizi non autorizzati.
- **Bosco:** il Custode delle Radici è un incontro Arcade dedicato. La vittoria viene registrata nella progressione della sessione e sblocca il passaggio all'Archivio insieme agli indizi e all'esplorazione.
- **Archivio:** la Sentinella dell'Archivio è un secondo incontro Arcade dedicato. La vittoria viene registrata e richiesta dal gate prima di accedere alla Sala del Sigillo.
- **Sala del Sigillo:** il Sigillo Vivente è un incontro dedicato; al 50% degli HP complessivi rimasti della squadra nemica entra nella seconda fase e riceve un incremento di attacco e velocità.
- **Ricompense:** la nuova RPC idempotente registra nel JSONB condiviso monete, XP, oggetti e un contatore condiviso di cura secondo le ricompense storiche. Le carte e gli inventari preesistenti non vengono modificati.
- **Sicurezza:** la RPC controlla autenticazione, membership, sessione attiva, città e capitolo corretto; le transizioni ai capitoli successivi richiedono anche il boss precedente sconfitto. Le vittorie ripetute restituiscono la ricevuta esistente senza duplicare ricompense.

Migration aggiunta: `202612060001_adventure_world_lumequieto_bosses.sql`. Va applicata soltanto dopo aver controllato lo storico reale delle migration Supabase. Non è stata eseguita sul database remoto in questo passaggio. La CI deve terminare con successo prima di considerare il codice verificato; resta necessario il playtest con due-cinque account reali.

**Limite residuo:** questo chiude il primo dungeon completo di riferimento, non i dungeon delle altre città, né l'intero inventario storico di minigiochi e interni. I modelli 3D del roster restano silhouette/estrusioni 2.5D, non 64 rig anatomici individuali.

## Incremento 5 dicembre 2026 — prove interattive in tutte le città

La schermata `AdventureWorldSystems` è stata riattivata e collegata al renderer 3D. Ogni landmark speciale apre la prova della propria città; i 14 prompt sono scritti individualmente e hanno tre risposte. La risposta viene ricontrollata dalla RPC, non accettata sulla sola parola del client.

- Un solo sigillo per città e per sessione; i tentativi errati non consumano ricompense.
- Le vittorie vengono salvate in `world_state.progression.city_activity_claims`; il contatore condiviso è `city_activity_marks` (massimo 14).
- La UI mostra il contatore, blocca i controlli di movimento mentre la prova è aperta e segnala quando un compagno ha già completato la prova.
- Migration: `202612060002_adventure_world_city_activities.sql`.

Questa è una prima attività breve comune a tutte le città, non sostituisce ancora i minigiochi specifici, i negozi e l'economia locale che restano nel backlog della fase 12. La migration deve essere applicata a Supabase dopo verifica dello storico remoto; la CI del commit corrente deve terminare prima di dichiarare il codice verificato.

## Incremento 5 dicembre 2026 — Modalità Infame condivisa

La sessione Avventura ora ha un campo difficoltà persistito in `world_state.difficulty`. Il selettore è disponibile all'host mentre la sessione è attiva; tutti i partecipanti vedono la stessa modalità. La RPC richiede autenticazione, membership, sessione attiva e host effettivo.

- **Normale:** statistiche originali dei nemici.
- **Infame:** +25% HP, +2 ATT, +2 DIF e +1 VEL a ogni squadra nemica degli incontri della campagna.
- Il Sigillo Vivente conserva inoltre la sua seconda fase al 50% degli HP nemici rimanenti.

Migration: `202612060003_adventure_world_difficulty.sql`. La modalità è condivisa e il combattimento rimane locale al client di ciascun partecipante; il sistema non è ancora una simulazione di battaglia server-authoritative.


## Estensione dei dungeon cittadini e della modalità cooperativa — 5 dicembre 2026

Aggiornamento del branch `main` successivo all'audit precedente:

- **Lumequieto:** i tre incontri authored (Custode delle Radici, Sentinella dell'Archivio, Sigillo Vivente) sono collegati al combattimento Arcade; la vittoria è registrata nella progressione della sessione con ricompensa idempotente. Il Sigillo Vivente ha una seconda fase.
- **Altre 13 città:** aggiunti tredici guardiani unici, uno per città, con arena circolare 3D dedicata, quattro pilastri, NPC interagibile e squadra nemica instradata al combattimento cooperativo. Tutti i boss dungeon entrano in una seconda fase quando la squadra nemica scende al 50% HP.
- **Ricompense:** la migration `202612060004_adventure_world_city_dungeon_bosses.sql` verifica utente autenticato, membership, sessione attiva, città corrente e ID boss atteso; registra vittoria e ricompensa una sola volta nella progressione condivisa. La migration è nel repository; applicazione remota Supabase non confermata.
- **Limite dungeon:** i tredici guardiani e le loro arene sono un primo livello giocabile di boss encounter, non equivalgono ancora a tredici dungeon completi con percorso interno, porte, puzzle, chiavi e stanze specifiche. Questi contenuti restano PARZIALI/DA IMPLEMENTARE.
- **Modalità Infame:** il selettore host e il valore condiviso sono presenti; gli avversari ricevono +25% HP, +2 ATT, +2 DIF e +1 VEL. Il combattimento resta calcolato sul client e non è anti-cheat/server-authoritative.
- **Modelli 3D:** non dichiarare completati i 64 personaggi riggati: i modelli attuali sono silhouette 2.5D estruse, non anatomie separate con skeleton e animazioni individuali.
- **Verifica automatica:** GitHub Actions run `47449687689` sul commit `66cdfd88` è concluso con esito success. Il successivo commit aggiunge le arene 3D; il relativo run va verificato separatamente. Non sostituisce test visivi e multiplayer reale.


## Aggiornamento modelli, rig e animazioni — 5 dicembre 2026

Le note precedenti che descrivono i Sognatori come sole silhouette 2.5D sono superate dall'implementazione successiva in `src/lib/adventureSognatoreRig.js`.

- Il roster completo di 64 personaggi dispone ora di profilo anatomico deterministico, corpo procedurale differenziato per tipologia, testa e dettagli facciali separati, accessori distintivi e appendici.
- Ogni rig espone uno skeleton nominato con hips, spine, chest, neck, head, spalle, gomiti, mani, cosce, ginocchia e caviglie. Busto, collo e otto segmenti degli arti sono mesh skinnate con pesi normalizzati.
- Sono presenti cicli idle e locomozione, blink temporizzato, movimento di ali/code e canali secondari per accessori specifici (proboscide, artigli, gemma, germoglio, antenna, cappello e creste).
- La scena Lumequieto usa i rig per incontri selvatici, avatar locale e avatar remoti, mantenendo l'artwork originale come stemma sul busto.
- Corretto il controller del player: l'animazione del rig riceve lo stato effettivo di movimento e salto, anziché restare sempre in idle. Il modello eredita orientamento e posizione dal gruppo avatar.

**Stato realistico:** prima implementazione funzionale dei 64 rig procedurali completata nel codice. Non sono ancora 64 modelli artistici indipendenti esportati in GLB/FBX né clip di animazione authored individualmente. Restano controllo visivo in browser/dispositivi, rifinitura delle silhouette per ogni identità e ottimizzazione delle performance su mobile. La CI sul commit più recente deve essere verificata prima di dichiarare stabile questo incremento.


## Rimozione di Lumequieto dal mondo giocabile — 7 dicembre 2026

- Lumequieto è stata rimossa dal catalogo canonico di Avventura 3D: le destinazioni giocabili sono ora 13.
- Il renderer unificato parte sempre dal capitolo città standard; la vecchia progressione a capitoli di Lumequieto non viene più montata nella route di Avventura.
- Le missioni residenti, le prove cittadine, il tema degli interni e le voci del catalogo non includono più Lumequieto.
- I vecchi capitoli e le relative migrazioni restano nell'archivio storico del repository, ma non costituiscono più una città selezionabile.
- La migrazione `202612070001_remove_lumequieto_city.sql` aggiorna le allowlist RPC e trasferisce le sessioni che puntavano a Lumequieto su Braciombra. Va applicata al database Supabase prima di considerare completata anche la rimozione lato server.

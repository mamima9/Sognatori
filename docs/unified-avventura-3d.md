# Sognatori — Avventura 3D unificata

## Direzione approvata

L'Avventura diventa un unico RPG 3D in terza persona, con esplorazione libera e in tempo reale, in sessioni condivise da 1 a 5 giocatori. L'esplorazione non usa turni né un ciclo obbligatorio di azioni. Soltanto gli scontri con Capi Fazione e Sognatori nemici passano al sistema di combattimento a turni dell'Arcade Sognatori.

La nuova Avventura sostituisce progressivamente sia il vecchio flusso di Avventura sia l'esperienza separata Avventura Coop. Il vecchio codice è una fonte di contenuti e sistemi da recuperare, non un vincolo sul nuovo flusso. Il rilascio in produzione è autorizzato dall'utente, ma va eseguito solo dopo verifiche di build, test, route, salvataggi e integrazioni principali; non sono autorizzate modifiche distruttive a dati o proprietà delle carte.

## Ricognizione del codice su main

Riferimento esaminato: commit 06894b59aa884c4d298b42a6f0a0ee4a4cbb7948.

- src/pages/Avventura.jsx: mondo 2D ampio, con movimento libero, collisioni, quattro aree, NPC, Sognatori selvatici, ciclo giorno/notte, minimappa, quest, risorse e progressione. È la fonte primaria per contenuti e sistemi di Avventura.
- src/pages/Amargenta3D.jsx: prototipo 3D Three.js già ricco di progressione, interazioni, inventario, quest, roster/party e integrazione con Arabnite. È un riferimento per il rendering 3D e per le meccaniche collezionabili, ma contiene logiche specifiche di Amargenta e non va semplicemente esposto come nuova Avventura.
- src/components/Lumequieto3D.jsx: scena Three.js con movimento continuo, camera in terza persona, collisioni, NPC, scrigni, controlli touch/joystick e rendering di avatar remoti. È una base tecnica riutilizzabile per il primo prototipo multiplayer, ma oggi rappresenta una mappa lineare a stage.
- src/pages/CooperativeCity14.jsx e src/components/game/CityXIVOnline.jsx: lobby/sessioni Supabase e presenza di giocatori fino a cinque; il gameplay online attuale è costruito intorno a fasi e turni, quindi va riutilizzata l'infrastruttura di sessione/presenza separandola dal loop di combattimento.
- src/components/game/AdventureBattle.jsx e src/lib/battleEngine.js: motore e UI per battaglie a turni, da riutilizzare per gli scontri specifici previsti.
- src/lib/sognatoriData.js: roster e abilità ufficiali; le abilità da battaglia sono già codificate e non devono essere confuse con le nuove abilità attive nel mondo 3D.
- src/lib/arabniteProgress.js e src/lib/arabniteCards.js: le ricompense e la collezione usano RPC Supabase per pacchetti, progressi, carte fisiche registrate, mercato e scambi. Il prototipo non deve simulare o duplicare queste proprietà in localStorage.

## Regole di progettazione

1. **Un solo mondo/loop di esplorazione**: movimento continuo, camera 3D, collisioni, interazioni contestuali e stato condiviso.
2. **Sessioni 1–5**: posizione e stato dei giocatori sincronizzati con autorità server/host ben definita, riconnessione e gestione dell'uscita. Nessuna risoluzione di turno durante l'esplorazione.
3. **Abilità in-world per ogni Sognatore**: creare un catalogo esplicito di abilità per personaggio e relativi trigger/feedback. Esempi vincolanti: Gunvallo spara caramelle e raccoglie monete; Piocino vola. Prima di assegnare abilità nuove, verificare roster, sprite, sistemi e comportamenti già presenti in Arabnite.
4. **Combattimento separato dall'esplorazione**: incontro con Capo Fazione o Sognatore nemico -> transizione alla battaglia Arcade a turni -> ritorno al mondo con esito, HP/progressione e ricompense coerenti.
5. **Carte**: una vittoria contro un Capo Fazione può sbloccare/aggiungere la carta Default nell'album secondo le regole esistenti. Distinguere sempre artwork sbloccato, carta fisica assegnata e istanza fisica con codice univoco. Preservare la collezione limitata, registrazione, inventario, pack, market e trade Supabase. Non azzerare né riscrivere proprietà già assegnate.
6. **Modalità Infame opzionale**: solo per 3–5 giocatori; un alleato segreto del boss ha obiettivi e sabotaggi nascosti. Progettare prima il modello di stato/autorizzazioni e le condizioni di vittoria, poi implementare.
7. **Persistenza**: migrare in modo esplicito i dati di progressione compatibili, mantenendo i salvataggi storici leggibili ove possibile. Non fare migrazioni distruttive.
8. **Qualità**: identità visiva Sognatori, mondo 3D coerente, UI leggibile, feedback chiari, controlli desktop e touch, prestazioni adeguate anche su dispositivi mobili.

## Sequenza di implementazione

- [ ] Definire un modello di stato condiviso per mondo, sessione, giocatori, party e progressione.
- [ ] Vertical slice 3D: movimento, camera, collisioni, un'area esplorabile, NPC/interazioni, salvataggio.
- [ ] Sessione realtime 1–5: lobby/ingresso, presence, broadcast movimento, riconnessione e validazione server-side.
- [ ] Catalogo abilità in-world e prime abilità end-to-end, inclusi Gunvallo e Piocino.
- [ ] Integrare progressivamente città, NPC, quest, risorse e crafting dell'Avventura esistente.
- [ ] Transizione battaglia Arcade e ritorno al mondo, prima con un nemico e poi con un Capo Fazione.
- [ ] Ricompense Default e integrazione album/carte usando esclusivamente le API/RPC esistenti e regole verificate.
- [ ] Modalità Infame opzionale.
- [ ] Test di regressione, playtest browser e dispositivi reali, quindi rilascio in produzione autorizzato.

## Criteri di rilascio

Non pubblicare finché non passano i test automatici e la build; le route nuove e quelle di ingresso devono funzionare; salvataggi e ripristino devono essere verificati; i flussi delle carte devono mantenere proprietà e codici; il multiplayer deve essere provato con più client. Distinguere nei report i test automatizzati da quelli manuali e non dichiarare playtest non effettuati.

## Lavoro preesistente da rivalutare

PR #62 (cityxiv-resident-quests) contiene incarichi residenti persistenti per undici città. I testi, gli obiettivi e le ricompense possono essere recuperati, ma l'implementazione va adattata al mondo realtime e non va integrato il vecchio loop a turni per l'esplorazione.

## Audit delle abilità in-world esistenti — 2 dicembre 2026

La ricognizione di `Amargenta3D.jsx` conferma che il prototipo 3D contiene già sette abilità attive, con comportamenti reali da riutilizzare e non reinventare:

| Sognatore | Abilità verificata | Comportamento presente |
|---|---|---|
| Talpitrippa | Scava | Crea una buca nel terreno davanti al personaggio |
| Ripple | Pesca | Vicino all'acqua aggiunge un pesce all'inventario |
| Moci-Moci | Arrampicata | Si aggancia alle pareti scalabili e sale tenendo W |
| Piocino | Volo | Mantiene una quota elevata tenendo Spazio e supera il fiume |
| Cervio | Scatto delle Dune | Applica una spinta in avanti |
| Gunvallo | Sparo di caramelle | Il proiettile colpisce i barattoli di Arabnite; il premio è +1 moneta tramite `sognatore_arabnite_claim_jar` |
| Rullino | Pattinata | Accelera sul ghiaccio; altrove esegue un salto pattinato |

Il nuovo modulo `src/lib/adventureWorldAbilities.js` rende queste sette abilità un catalogo esplicito, usato anche dalle etichette dei controlli 3D. Non assegna poteri inventati agli altri personaggi: il test di copertura mantiene visibile il numero di Sognatori ancora da mappare. La copertura attuale è quindi una base verificata, non ancora il completamento del requisito “un'abilità per ogni Sognatore”.

### Vincoli trovati nel multiplayer esistente

- `Lumequieto3D` ha già movimento libero, camera in terza persona, collisioni, joystick touch e avatar remoti, ma le sue quattro mappe sono ancora una progressione lineare a stage.
- `CityXIVOnline` offre lobby, heartbeat, posizione remota e stanze fino a cinque giocatori, ma il suo stato condiviso e le RPC di gioco mantengono il vecchio loop a fasi/azioni: va separato il trasporto della sessione dal gameplay a turni.
- La migrazione `202611270001_cityxiv_online_coop.sql` accetta soltanto 2–5 giocatori e `cityxiv_character_stats` riconosce i primi 29 ID. Le RPC di creazione/ingresso rifiutano quindi personaggi 30–64. Non basta riutilizzare quelle RPC per una nuova Avventura 1–5 con tutto il roster: servirà un percorso realtime dedicato o un'estensione SQL additiva e verificata.

### Vincoli della collezione

- `sognatore_arabnite_open_default_pack` sblocca artwork in `discovered_artwork_ids` e contabilizza i doppioni: non assegna carte fisiche.
- `sognatore_adli_claim_reward` è distinto: richiede 64 artwork, assegna tre istanze fisiche non possedute, conserva seriali e registra le transazioni di tipo `PACK`.
- Le ricompense dei Capi Fazione dovranno distinguere lo sblocco artwork dalla proprietà di un'istanza fisica; nessuna modifica alle proprietà esistenti è necessaria per il catalogo di abilità.

Questa ricognizione è una verifica statica del codice. Non equivale a un playtest browser, multiplayer o mobile.


## Fondazione sessioni realtime — 2 dicembre 2026

Il secondo incremento prepara un backend dedicato all'Avventura unificata, senza riutilizzare le RPC a turni di City XIV:

- Nuove tabelle additive `adventure_world_sessions` e `adventure_world_players`, con sessioni da 1 a 5 giocatori, codice stanza, host, presenza, stato mondo versionato e posizione 3D.
- RPC server-side per creare/unirsi a una sessione, confermare la presenza, avviare, riprendere, inviare heartbeat e aggiornare la posizione. Gli aggiornamenti posizione sono validati e limitati lato server; l'host passa a un membro attivo se resta assente oltre 90 secondi.
- RLS: le tabelle sono leggibili soltanto dai membri della sessione; scritture dirette revocate ai client e mutate tramite funzioni `SECURITY DEFINER` con `search_path` fissato.
- La allowlist SQL contiene tutti i 64 ID ufficiali del roster e un test impedisce che diverga da `ROSTER`.
- Il client `src/lib/adventureWorldSession.js` normalizza richieste/coordinate, filtra avatar remoti scaduti e sottoscrive gli eventi Postgres Changes delle sole tabelle nuove.

**Verifica successiva:** l'utente ha applicato la migrazione al progetto Supabase e ha verificato entrambe le tabelle realtime e tutte le dieci RPC. L'utente ha anche confermato il funzionamento del multiplayer con più giocatori. Il playtest touch su dispositivo reale e i casi limite di riconnessione/host handoff restano da verificare.


## Prima vertical slice giocabile — 2 dicembre 2026

Aggiunte le route `/avventura`, `/avventura-3d` e `/avventuraprova`, tutte collegate alla nuova Avventura unificata. Il 2 dicembre 2026 la PR #63 è stata integrata in `main` e la Production deployment Vercel è risultata `READY`. `/avventura` è ora l'ingresso ufficiale; `/avventura-classica` resta come fallback e `/avventura-coop` è conservata durante la transizione. Il ritorno dal login conserva il percorso richiesto.

- Lobby dedicata con scelta di tutti i 64 Sognatori, sessioni da 1 a 5, codice stanza, conferma dei partecipanti e avvio host.
- Prima area 3D collegata a `Lumequieto3D`: Piazza delle Lanterne, movimento libero, camera in terza persona, collisioni, joystick touch, interazioni e avatar remoti.
- La nuova UI usa esclusivamente le RPC `adventure_world_*` e Postgres Changes delle nuove tabelle; non chiama azioni, turni o statistiche del vecchio City XIV.
- Riconnessione tramite sessione precedente, heartbeat e passaggio host dopo assenza prolungata. L'uscita rimuove soltanto la membership temporanea della sessione; non tocca profili, salvataggi o carte. La scena usa un aggiornamento posizione a 4 Hz in modalità realtime (il vecchio utilizzo di Lumequieto3D conserva il proprio intervallo più lento).

La route unificata è stata rilasciata su `/avventura`. La migrazione SQL è stata applicata dall'utente: entrambe le tabelle `adventure_world_sessions` e `adventure_world_players` risultano presenti e abilitate a Realtime; tutte le 10 RPC `adventure_world_*` risultano create. L'utente ha confermato il multiplayer con più giocatori. Restano da verificare i controlli touch su dispositivi reali e i casi limite di riconnessione/host handoff.


## Correzione migrazione e sincronizzazione verticale — 2 dicembre 2026

- La revisione SQL della prima sessione realtime ha individuato un delimitatore dollar-quoted non chiuso nella funzione `adventure_world_leave_session`. È stato corretto prima di applicare la migrazione al progetto remoto; il test Node ora controlla apertura e chiusura del corpo di tutte le dieci funzioni della migrazione.
- La scena 3D trasmette ora tutte le coordinate della posizione (`x/y/z`) e l'orientamento (`yaw`) invece di azzerare quota e direzione. Gli avatar remoti riproducono quota e rotazione, così il movimento aereo può essere condiviso.
- Piocino usa nella nuova area la stessa logica riconoscibile del prototipo: F avvia il salto/volo e tenere premuto Spazio mantiene la quota; il pulsante touch dedicato consente di mantenere il volo su mobile. In quota può superare gli ostacoli e si muove più rapidamente.
- La migrazione sessioni è stata applicata e verificata dall'utente sul database remoto. La sincronizzazione è coperta da test automatizzati e il multiplayer con più giocatori è stato confermato dall'utente; il test touch su dispositivo reale resta necessario.


## Realtime state update senza refetch — 2 dicembre 2026

- La sottoscrizione realtime aggiorna ora incrementalmente la lista locale dei giocatori usando i payload INSERT/UPDATE/DELETE di Postgres Changes. Gli aggiornamenti posizione non lanciano più due SELECT completi per ogni evento: il fetch completo resta per idratazione iniziale e dopo le azioni di lobby.
- Aggiunti test per aggiornamento posizione, ingresso/uscita, ordinamento stabile e rifiuto di eventi provenienti da un'altra sessione.


## Catalogo delle 14 città e viaggio condiviso — 2 dicembre 2026

Il primo incremento della conversione città 3D aggiunge:

- Catalogo esplicito di 14 ambientazioni: le undici città di campagna (Braciombra, Ferrovia, Verdelume, Altacielo, Crocevia, Auroria, Zuccherìa, Marequieto, Zannaforte, Arcania e Salmastra) più Lumequieto, Arabnite e Amargenta.
- Palette, bioma, landmark centrale, due aree esplorabili e identità architettonica per ciascuna città. Il renderer Three.js crea piazza, edifici, landmark tematico, vegetazione/elementi ambientali, residenti e scrigno.
- Le undici città della campagna riutilizzano i nomi e i dialoghi dei residenti già presenti in `ADVENTURE_FACTION_LORE`; Arabnite mantiene i personaggi/loop riconoscibili del bazar, mentre Amargenta conserva il suo tema di borgo del caffè. Lumequieto mantiene la scena 3D esistente come punto di partenza.
- Selettore città per l'host: il cambio destinazione aggiorna `world_state.city_id` e riporta tutti i membri della sessione allo spawn comune. Gli ospiti ricevono la modifica tramite Postgres Changes.
- Nuova migrazione additiva `202612020002_adventure_world_city_travel.sql`: RPC host-only, allowlist delle 14 città, aggiornamento dello stato condiviso e reset della posizione dei soli membri della sessione. Non modifica salvataggi storici, profili, inventari o proprietà delle carte.
- Test automatici aggiunti per copertura del catalogo, trasferimento dei residenti, validazione città e sicurezza della RPC.


- Sono mantenuti i permessi storici: Avventura resta riservata agli account autorizzati/alla campagna Arcade completata; Amargenta e il suo bazar Arabnite restano città private selezionabili soltanto dall'account Bibito. La RPC verifica il permesso lato server, non si affida al solo menu client.

**Stato del porting:** questo è il basamento visivo e il sistema di viaggio condiviso, non la conversione completa di tutte le quest, dungeon, capi fazione, edifici interni, incontri selvatici e ricompense della vecchia Avventura. Questi contenuti vanno migrati e collegati progressivamente a ciascuna scena 3D, mantenendo le rispettive regole di progressione. La migrazione SQL di viaggio deve essere applicata al progetto Supabase prima di usare il selettore città in una sessione reale. Restano da eseguire il playtest multi-account, il controllo touch su dispositivi reali e la verifica delle integrazioni di progressione.


## Dettagli naturali di Lumequieto — 2 dicembre 2026

La scena naturale ora usa un generatore decorativo deterministico per distribuire ciuffi d'erba, fiori e pietre in modo coerente tra i caricamenti. Le istanze Three.js sono raggruppate per contenere le draw call; su viewport mobile la densità è ridotta. Sentieri, ruscello, portale, edifici, fontana, residenti e scrigni restano liberi da decorazioni sovrapposte. Le decorazioni non alterano collisioni, raccolte, inventario, salvataggi o proprietà delle carte.

I test Node coprono seed stabile, limiti della mappa, corridoi di movimento, densità mobile e assenza di decorazioni nell'arena del Sigillo. La resa grafica e gli FPS su dispositivi reali restano da verificare manualmente.

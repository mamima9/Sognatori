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

**Limiti di questo incremento:** la migrazione è aggiunta al repository ma non è stata applicata al progetto Supabase; quindi RPC e canale realtime non sono ancora verificabili contro il database remoto. La nuova UI lobby/mondo non è ancora collegata a questo adapter e non è stato eseguito un test multiplayer con più browser. Il prossimo passaggio è applicare/verificare la migrazione in Supabase e collegare il primo mondo 3D alla nuova sessione, senza dipendere dalle azioni a turni di City XIV.


## Prima vertical slice giocabile — 2 dicembre 2026

Aggiunta la route Preview `/avventura-3d` e il suo alias `/avventuraprova`, senza sostituire ancora le route esistenti. Entrambi puntano alla stessa Avventura unificata; il ritorno dal login conserva il percorso richiesto. Sul dominio ufficiale il nuovo percorso sarà disponibile soltanto dopo il rilascio approvato.

- Lobby dedicata con scelta di tutti i 64 Sognatori, sessioni da 1 a 5, codice stanza, conferma dei partecipanti e avvio host.
- Prima area 3D collegata a `Lumequieto3D`: Piazza delle Lanterne, movimento libero, camera in terza persona, collisioni, joystick touch, interazioni e avatar remoti.
- La nuova UI usa esclusivamente le RPC `adventure_world_*` e Postgres Changes delle nuove tabelle; non chiama azioni, turni o statistiche del vecchio City XIV.
- Riconnessione tramite sessione precedente, heartbeat e passaggio host dopo assenza prolungata. L'uscita rimuove soltanto la membership temporanea della sessione; non tocca profili, salvataggi o carte. La scena usa un aggiornamento posizione a 4 Hz in modalità realtime (il vecchio utilizzo di Lumequieto3D conserva il proprio intervallo più lento).

La route è un prototipo Preview e non sostituisce ancora `/avventura`. La migrazione SQL deve essere applicata al progetto Supabase prima di provare lobby e sincronizzazione reale. In assenza della migrazione la UI mostra l'errore del backend, senza creare fallback locali che simulino un multiplayer funzionante. La sincronizzazione multi-client e il playtest touch reale restano da verificare.


## Correzione migrazione e sincronizzazione verticale — 2 dicembre 2026

- La revisione SQL della prima sessione realtime ha individuato un delimitatore dollar-quoted non chiuso nella funzione `adventure_world_leave_session`. È stato corretto prima di applicare la migrazione al progetto remoto; il test Node ora controlla apertura e chiusura del corpo di tutte le dieci funzioni della migrazione.
- La scena 3D trasmette ora tutte le coordinate della posizione (`x/y/z`) e l'orientamento (`yaw`) invece di azzerare quota e direzione. Gli avatar remoti riproducono quota e rotazione, così il movimento aereo può essere condiviso.
- Piocino usa nella nuova area la stessa logica riconoscibile del prototipo: F avvia il salto/volo e tenere premuto Spazio mantiene la quota; il pulsante touch dedicato consente di mantenere il volo su mobile. In quota può superare gli ostacoli e si muove più rapidamente.
- La migrazione resta non applicata al database remoto. Questi cambiamenti sono verificati tramite test/build automatizzati; il test con due account/browser separati e il test touch su dispositivo reale restano necessari.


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

## Porting dei contenuti storici — aggiornamento 2 dicembre 2026

Il conteggio storico è stato riallineato: le **13 città originali** sono le undici città di fazione, Lumequieto e Amargenta. Arabnite è la quattordicesima destinazione, aggiunta come città speciale collegata al bazar.

Sono stati collegati alla nuova scena 3D:

- Tutti i 44 punti di interesse speciali già definiti per le undici città di fazione (ADVENTURE_CITY_SPECIALS), con oggetti 3D tematici e interazione contestuale.
- Sei edifici visitabili per ciascuna città di fazione. L'interazione apre il componente originale AdventureHouseInterior, con i sei layout, i residenti, i dialoghi e i libri di lore. Aggiunti temi e racconti specifici anche per Lumequieto, Amargenta e Arabnite.
- Lumequieto usa ora lo stesso renderer cittadino 3D, con sei residenti, sei case, piazza-fontana, otto lanterne, i quattro punti di interesse speciali e il sentiero del Bosco dei Sussurri; la vecchia scena lineare non è più l’unico contenuto del punto di partenza.
- Le aree selvagge originali (ADVENTURE_WILD_AREAS) e i roster di Sognatori selvatici per le città di fazione; i roster speciali di Amargenta e Arabnite sono collegati ai rispettivi ambienti.
- I Capi Fazione e le loro squadre: l'interazione con il capo apre AdventureCampaign, riutilizzando il combattimento a turni, le prove di legame/reclutamento e i salvataggi storici per utente. Gli incontri selvatici aprono lo stesso flusso di legame.
- Le sette abilità in-world già verificate nel prototipo: Scavo di Talpitrippa, Pesca di Ripple, Arrampicata di Moci-Moci, Volo di Piocino, Scatto delle Dune di Cervio, Sparo di caramelle di Gunvallo e Pattinata di Rullino.
- Arabnite: cinque pickup delle bustine Default, cinque bersagli per Gunvallo, interazione con Brama/Trix/Adli, album dei 64 artwork, apertura/acquisto bustine, vendita doppioni, premio di Adli e mercato delle carte numerate. Le azioni usano gli RPC e le API Supabase già esistenti.
- Vittoria sui Capi Fazione: nuova migration 202612020003_adventure_boss_card_rewards.sql per assegnare una carta Default fisica unica per utente e per capo, idempotente, scegliendo dal pool di carte COMUNI o RARE non assegnate. La migration deve essere applicata a Supabase prima che il premio sia riscattabile.
- I salvataggi storici che hanno già sconfitto un capo possono richiedere la carta mancante riaprendo l’incontro con quel capo: il riscatto server è idempotente per utente/città.

### Cosa resta da completare e verificare

- La resa 3D non è ancora una ricostruzione visiva fedele di ogni singolo ambiente storico: il primo passaggio usa geometrie tematiche per i punti di interesse e richiede ancora rifinitura di edifici, dungeon, interni speciali, nemici ambientali, eventi e dettagli di ciascuna mappa.
- Gli undici incarichi residenti della PR #62 sono stati portati nel mondo 3D con stato condiviso e RPC server-authoritative; restano da verificare le migration 004/005 sul database remoto e i flussi realtime con due account.
- Il sistema di battaglia/legame riutilizzato da AdventureCampaign mantiene ancora il salvataggio locale storico per utente; non è ancora una progressione di battaglia condivisa e autoritativa tra i membri della sessione multiplayer.
- Le abilità verificate sono sette: il catalogo non inventa ancora un potere per gli altri Sognatori.
- Vanno verificati in browser gli incontri, le sei case, le vene nascoste, il pickup pack, i bersagli Gunvallo, la collezione, il mercato e il premio boss, sia con account diversi sia su mobile.
- La migration 202612020003 non è stata applicata dall'assistente: va eseguita nel SQL Editor Supabase prima di provare il premio Default.
- La build Production non è stata aggiornata con gli ultimi commit: Vercel ha rifiutato la creazione di un nuovo deployment per il limite API giornaliero del team (oltre 100 deployment, finestra di 24 ore). Non dichiarare questi ultimi cambiamenti pubblicati finché un deployment non risulta READY.

**Stato del porting:** la nuova Avventura ora recupera i principali contenuti interattivi delle 13 città storiche, più Arabnite come quattordicesima destinazione. Non va ancora considerata una migrazione completa né un rilascio verificato: restano la rifinitura visuale, l'integrazione multiplayer della progressione e i test reali sopra elencati.

## Incarichi residenti realtime e ripristino città — 2 dicembre 2026

La PR Draft #62 è stata portata nel mondo 3D senza unirla e senza reintrodurre l'esplorazione a turni. Il primo residente delle undici città fazione apre il dialogo quest; tre nodi per città aggiornano una progressione condivisa in world_state.progression. La RPC valida membership, sessione attiva, città corrente, azione e nodo consentito sotto lock della riga sessione. I kit da campo hanno un limite di tre; oltre il limite la ricompensa diventa tre materiali della fazione.

Le migration 202612020004_adventure_world_resident_quests.sql e 202612020005_adventure_world_expedition_inventory.sql sono nel repository ma devono essere applicate a Supabase in ordine prima dell'utilizzo remoto; se 004 è già stata applicata, applicare 005. I test Node verificano dati authored, nodi, reward, wrapper RPC e guardrail statici SQL; non sostituiscono il test contro Supabase reale.

La checklist per le 13 città originali più Arabnite è in docs/adventure-city-restoration-checklist.md. La base 3D non viene considerata prova di ripristino completo dei contenuti storici.

## Vene nascoste realtime — 2 dicembre 2026

Sono stati recuperati dal vecchio Avventura.jsx i quattro nomi di zona (Prato dei Sogni, Bosco delle Ombre, Monti di Cenere e Valle Dorata) e i tre indizi authored per ciascuna delle undici fazioni. La nuova scena colloca 44 nodi di vena, quattro per città, con tre scoperte progressive ciascuno.

La ricompensa mantiene la sequenza originale 1/2, il bonus +3 del kit e la progressione dell'incarico residente attivo. Al secondo indizio si apre la scelta safe/deep/skip: l'estrazione profonda è stata adattata a un'attesa realtime di due secondi, senza ripristinare azioni o turni. Le RPC verificano membership, sessione, città, zona, stato pendente e cap dei materiali sotto lock della riga sessione.

La migration 202612020006_adventure_world_hidden_veins.sql è additiva e deve essere applicata dopo le migration 004 e 005. I test Node verificano i 44 nodi, i 33 testi legacy, i wrapper RPC e i guardrail statici SQL; i test contro Supabase remoto e il playtest multiplayer restano da eseguire.

## Inventario spedizione e kit da campo nel mondo 3D

I nodi quest sono trattati come scoperte di risorsa: usano il payout storico 1/2 in sequenza e, se il gruppo possiede un kit, lo consumano una volta aggiungendo il bonus +3. Il materiale viene aggiunto all'inventario condiviso e il contatore dell'incarico avanza sulla quantità realmente guadagnata, senza retrocedere quando i materiali vengono spesi. Il crafting server-authoritative converte tre materiali di fazione in un kit, con limite di tre e preservazione delle eventuali chiavi legacy non riconosciute.

Per ora il contatore di scoperta è per città perché le zone/vene storiche non sono ancora state portate nel renderer 3D. Il prossimo passaggio è ripristinare le vene nascoste authored, le loro scelte safe/deep/skip e il conteggio per zona, collegandole alla stessa RPC.


## Audit integrazione PR #68 — 3 dicembre 2026

La verifica del branch `automation/resident-quests-check-20261202` mostra che il porting delle quest residenti è già presente su `main` tramite `src/lib/cityxiv/residentQuests.js`, `src/lib/cityxiv/expeditionResources.js`, `src/lib/adventureWorldSession.js`, `Lumequieto3D.jsx`, `UnifiedAvventura3D.jsx` e le migration 004/005. Il flusso attivo usa la RPC unica `adventure_world_apply_progression`, con azioni allowlist (`accept_quest`, `collect_resource`, `complete_quest`, `craft_field_kit`), membership/session/city checks e lock della sessione.

La PR #68 propone una seconda implementazione parallela (`adventureWorldQuests.js` e RPC separate `adventure_world_resident_quest_action`, `adventure_world_collect_faction_material`, `adventure_world_craft_field_kit`) e modifica nuovamente i componenti 3D già aggiornati su `main`. Il branch è divergente (2 commit avanti e 14 indietro al controllo del 3 dicembre 2026). Non va unito né cherry-pickato integralmente: duplicherebbe la logica di progressione e rischierebbe di sovrascrivere gli aggiornamenti mobile e le vene nascoste. La PR #62 resta separata e non viene unita.

È stato aggiunto un test di regressione che collega catalogo quest, nodi 3D, eventi residenti, UI della sessione e guardrail SQL. La presenza dei file migration nel repository non prova la loro applicazione sul progetto Supabase remoto; verificare separatamente 004, 005 e 006 prima di dichiarare il loop operativo sul database remoto.


## Recupero sistemi narrativi storici — 3 dicembre 2026

Audit della versione precedente di `AdventureWorldSystems.jsx` tramite cronologia Git (implementazione presente prima del commit che disattivò temporaneamente eventi e attività, 16 novembre 2026). I dati originali sono stati conservati in `src/lib/legacyAdventureWorldContent.js` senza riattivare il vecchio salvataggio locale:

- 11 quest narrative a scelta, una per ciascuna città fazione;
- 5 archetipi di evento temporaneo (Pioggia di stelle, Mercante itinerante, Vento anomalo, Eco notturna, Festa di fazione);
- 11 indizi segreti, inclusi riferimenti a stanza dimenticata, sorgente, ponte, ingresso sommerso, camera runica e varco tra minerali.

Questi contenuti sono **recuperati come dati authored, non ancora giocabili nella nuova Avventura 3D**. Il vecchio componente usava `localStorage`, timer derivati dall'orologio locale e scelte salvate soltanto sul dispositivo; riattivarlo direttamente in multiplayer produrrebbe progressi divergenti tra membri. Prima della riattivazione occorrono stato condiviso server-authoritative, regole di idempotenza, finestre temporali determinate dal server e UI realtime. Il test `tests/legacy-adventure-world-content.test.js` protegge conteggio, identità e testi essenziali, e impedisce di confondere l'archivio con una feature attiva.

### Checklist storica per città

Legenda: **presente** = contenuto/identità già collegati alla scena 3D; **parziale** = esiste una parte, non l'intero sistema storico; **da portare** = dati recuperati ma non giocabili; **audit aperto** = non ancora individuato/verificato un contenuto authored completo. Nessuna voce dungeon/puzzle/minigioco viene marcata completa sulla sola base di un placeholder.

| Città originale | Identità/POI e roster | Quest residente e risorse | Quest narrativa a scelta | Eventi/segretI | Dungeon, puzzle, minigiochi |
|---|---|---|---|---|---|
| Braciombra | presente | presente | da portare | da portare | audit aperto |
| Ferrovia | presente | presente | da portare | da portare | audit aperto |
| Verdelume | presente | presente | da portare | da portare | audit aperto |
| Altacielo | presente | presente | da portare | da portare | audit aperto |
| Crocevia | presente | presente | da portare | da portare | audit aperto |
| Auroria | presente | presente | da portare | da portare | audit aperto |
| Zuccherìa | presente | presente | da portare | da portare | audit aperto |
| Marequieto | presente | presente | da portare | da portare | audit aperto |
| Zannaforte | presente | presente | da portare | da portare | audit aperto |
| Arcania | presente | presente | da portare | da portare | audit aperto |
| Salmastra | presente | presente | da portare | da portare | audit aperto |
| Lumequieto | presente | parziale | — | audit aperto | audit aperto |
| Amargenta | presente, accesso ristretto | sistemi specifici da verificare | — | audit aperto | audit aperto |
| Arabnite (destinazione aggiunta) | presente, accesso ristretto | bazar/vasetti/album presenti | — | audit aperto | audit aperto |

**Precisazione sull'audit dungeon:** la ricerca nel tree corrente non ha individuato moduli/file dedicati con nomi dungeon, puzzle, minigame, scrigni o grotte. Questo non prova che non esistano dati incorporati in componenti più grandi o asset: la ricognizione di `Avventura.jsx`, `Amargenta3D.jsx` e degli asset deve continuare con estrazione mirata. Le celle restano aperte fino a verifica di layout, trigger, ricompense e comportamento nella nuova scena.

**Sicurezza contenuti speciali:** le nuove righe documentano Arabnite e Amargenta senza ampliare autorizzazioni; i relativi controlli server-side e restrizioni esistenti non vengono modificati.

## Scrigni di fazione nella Avventura realtime — 3 dicembre 2026

Il vecchio renderer contieneva scrigni esplorativi, ma nel nuovo mondo 3D gli scrigni cittadini erano soltanto interactable con dialogo: non esisteva ancora una ricompensa condivisa e persistente. Il nuovo flusso porta gli undici scrigni delle città fazione a una claim server-authoritative:

- identificatore allowlist: `<cityId>-city-chest`, uno per ciascuna delle undici città fazione;
- apertura idempotente per sessione, con lock della riga `adventure_world_sessions`;
- verifica di autenticazione, membership, stato `playing` e città corrente;
- ricompensa di 2 materiali della fazione, aggiunti a `world_state.progression.materials`;
- se è accettata la quest residente della stessa città/materiale, la ricompensa avanza anche il relativo contatore;
- Amargenta e Arabnite non sono incluse nell'allowlist e non ricevono nuovi accessi o ricompense.

La migration additiva è `202612030001_adventure_world_city_treasures.sql`; il client valida sessione, città e ID prima di chiamare la RPC. I test coprono il wrapper, l'allowlist, l'idempotenza e il collegamento scena/evento. La migration deve ancora essere applicata al progetto Supabase remoto prima che la ricompensa sia disponibile in produzione. Non sono stati modificati inventari carte, album, seriali o proprietà.

Questa implementazione copre gli scrigni cittadini delle undici fazioni; gli scrigni narrativi di Lumequieto (Piazza/Bosco/Archivio) e i portali/rune non sono dichiarati completati: richiedono un audit e una progressione specifica, senza riutilizzare ricompense inventate o il vecchio costo a turni.

| Sistema | Stato |
|---|---|
| 11 scrigni cittadini fazione | Porting server-authoritative nel codice; migration remota da applicare |
| Scrigni narrativi Lumequieto | Audit/porting aperto |
| Portali e sequenze rune | Audit/porting aperto |
| Tesori e dungeon storici aggiuntivi | Audit storico aperto |

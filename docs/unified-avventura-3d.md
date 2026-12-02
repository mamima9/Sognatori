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
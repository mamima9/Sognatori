# Modalità Avventura — roadmap RPG

## Visione

La Modalità Avventura deve diventare un RPG 3D esplorabile e persistente, costruito attorno ai 64 Sognatori e ai 13 distretti attivi. Il giocatore deve poter esplorare, parlare con gli abitanti, accettare missioni, raccogliere materiali, trovare tesori, risolvere enigmi, affrontare dungeon, superare prove di fazione composte da quattro Sognatori e sbloccare nuove aree.

Nel prodotto e nell'interfaccia usare sempre il termine **distretto** (mai «città»). Gli identificatori tecnici storici come `city_id`, `p_city_id` e i nomi delle funzioni SQL non vanno rinominati in modo massivo: sono contratti interni già usati da RPC, migrazioni e salvataggi. La terminologia visibile al giocatore può essere aggiornata senza rompere tali contratti.

## Vincoli da preservare

- Modalità Avventura multiplayer in tempo reale per sessioni da 1 a 5 giocatori.
- Esplorazione e attività cooperative in tempo reale.
- Le sfide contro Capi fazione e Sognatori nemici restano a turni, come in Arcade.
- Conservare i sistemi già presenti: missioni degli abitanti, raccolta materiali, Kit da campo/crafting, eventi Vena nascosta, scrigni del tesoro, diario spedizione, checkpoint e salvataggi.
- Non ripetere né rigenerare le migrazioni SQL che l'utente ha già applicato. Prima di proporre qualsiasi migrazione nuova, verificare lo schema e dimostrare che è indispensabile.
- Non rimuovere o sovrascrivere progressi esistenti, inventario, carte, profili o dati degli utenti.
- Validare lato server le ricompense e le azioni che modificano la progressione condivisa, evitando duplicazioni e replay.
- Mantenere i 13 distretti attivi; Lumequieto è stato ritirato.

## Sistemi di gioco e criteri di completamento

### 1. Missioni e NPC
- NPC con identità, dialoghi contestuali e missioni disponibili/accettate/completate.
- Categorie: principali, secondarie, raccolta, caccia, investigative, esplorazione, leggendarie, giornaliere/settimanali e cooperative.
- Diario missioni con obiettivi, avanzamento, ricompense e stato.
- Le missioni devono essere idempotenti e salvate per giocatore o sessione secondo il loro ambito.

**Completamento:** una missione può essere accettata, avanzata e riscattata una sola volta; riaprendo la sessione il suo stato resta coerente.

### 2. Raccolta, inventario e crafting
- Nodi di risorse riconoscibili e interagibili nel mondo 3D.
- Risorse coerenti con il tema e il materiale di ciascun distretto.
- Raccolta singola, strumenti e abilità specifiche dei Sognatori dove previste.
- Inventario leggibile, quantità convalidate e ricette di crafting.
- Integrare la raccolta con le missioni senza contare due volte lo stesso bottino.

**Completamento:** raccolta e crafting aggiornano inventario e missioni in modo atomico, senza duplicazioni.

### 3. Scrigni, segreti e tesori
- Scrigni comuni, rari, epici, leggendari e sigillati.
- Tesori nascosti dietro indizi, passaggi, condizioni ambientali o abilità.
- Ricompense configurate per contenuto e rarità, con limiti e stato di apertura persistente.
- Diario/Bestiario/Segreti aggiornati quando il giocatore scopre un contenuto.

**Completamento:** uno scrigno non può essere reclamato più volte dallo stesso avente diritto; le ricompense vengono assegnate solo dal server.

### 4. Enigmi e accessi speciali
- Enigmi ambientali, simbolici, meccanici, basati sulle abilità e cooperativi.
- Porte, chiavi, sigilli e portali con condizioni di sblocco esplicite.
- Indizi presenti nell'ambiente e feedback chiaro in caso di errore o soluzione.
- Le abilità dei Sognatori devono aprire possibilità alternative, senza rendere obbligatorio possedere una sola specie.

**Completamento:** la soluzione è verificata dal server e lo sblocco persiste tra le sessioni.

### 5. Dungeon
- Dungeon composti da ingresso, stanze, percorsi, ostacoli, enigmi, aree segrete, checkpoint e uscita.
- Varianti tematiche coerenti con i distretti.
- Progressione in solo e in cooperativa, con difficoltà bilanciata.
- Rientro e ripresa dal checkpoint senza duplicare bottino o azzerare progressi validi.

**Completamento:** il dungeon è attraversabile dall'inizio alla fine, con collisioni, porte e interazioni funzionanti anche su dispositivi mobili.

### 6. Prove di fazione e nemici dei dungeon
- Nemici ambientali con comportamenti e ruoli distinguibili.
- Ogni distretto propone una prova contro quattro Sognatori della fazione, affrontata con il sistema di combattimento a turni di Arcade.
- La vittoria concede la fiducia completa della fazione e sblocca il portale verso il distretto successivo.
- Non esistono boss tradizionali come requisito per avanzare nella sequenza dei distretti.
- Conservare la regola di combattimento: esplorazione e cooperazione in tempo reale; le prove dei quattro Sognatori e gli incontri con Sognatori nemici restano a turni come Arcade.
- Vittoria della prova, fiducia della fazione e sblocco del portale convalidati lato server.

**Completamento:** vittoria, fiducia della fazione, sblocco del portale e ricompense restano sincronizzati per tutti i membri della sessione.

### 7. Sblocco aree e progressione
- Sblocchi tramite missioni, prove di fazione, reliquie, chiavi, enigmi e abilità.
- Progressione dell'esploratore separata dalla progressione individuale del Sognatore.
- XP, livelli, titoli, distintivi, cosmetici e reliquie con regole trasparenti.
- Ritorno in aree già visitate con nuove abilità per scoprire percorsi prima inaccessibili.

**Completamento:** progressi permanenti, condizioni di sblocco verificabili e nessuna perdita al riavvio.

### 8. Eventi del mondo
- Eventi di distretto, raccolte collettive, invasioni, tesori temporanei e incontri cooperativi speciali.
- Calendario e condizioni deterministici lato server.
- Premi con limiti, durata e criteri di partecipazione espliciti.

**Completamento:** tutti i membri vedono lo stesso evento e non possono riscattare più del dovuto.

## Ordine di implementazione

1. **Audit e stabilizzazione:** verificare i sistemi esistenti, i test, i salvataggi e i flussi RPC; distinguere ciò che è già operativo da ciò che è solo pianificato.
2. **Fondamenta RPG:** consolidare missioni/NPC, inventario, raccolta, crafting, scrigni e diario usando i sistemi già presenti.
3. **Esplorazione profonda:** aggiungere segreti, enigmi, chiavi, porte e sblocchi speciali.
4. **Dungeon:** costruire un primo dungeon completo e riutilizzabile come modello per gli altri distretti.
5. **Combattimento e prove di fazione:** integrare nemici ambientali e le prove a turni contro quattro Sognatori della fazione, senza boss tradizionali come gate dei distretti.
6. **Progressione e contenuti:** livelli, ricompense, eventi e distribuzione dei contenuti nei 13 distretti.
7. **Verifica finale:** test unitari, test di integrazione, build e controllo multiplayer/mobile prima del rilascio.

## Regola di rilascio

Ogni fase deve arrivare con modifiche piccole e verificabili, test pertinenti e build riuscita. Non dichiarare una funzione completata solo perché esiste un componente o un'interfaccia: deve essere giocabile, persistente e correttamente sincronizzata.
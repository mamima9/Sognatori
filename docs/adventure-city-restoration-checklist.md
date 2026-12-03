# Avventura 3D — checklist di ripristino delle 13 città originali

Ultimo audit: 2 dicembre 2026. La presenza di una palette, un bioma o una scena 3D non certifica il ripristino dei contenuti storici.

Legenda: **Base 3D presente** indica solo catalogo e renderer. **Portato nel codice** indica trasferimento e test automatici. **Da verificare/recuperare** resta aperto finché contenuti e comportamento non sono confrontati con le fonti storiche e provati.

## Città originali (13)

| Città | Base 3D | Incarico residente | NPC/dialoghi storici | Landmark e interni | Aree selvagge/roster | Vene/risorse | Dungeon/enigmi/minigiochi | Tesori/negozi/economia | Musica/ambience | Abilità/progressione |
|---|---|---|---|---|---|---|---|---|---|---|
| Lumequieto | Presente | N/A | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | Da recuperare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Braciombra | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Ferrovia | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Verdelume | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Altacielo | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Crocevia | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Auroria | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Zuccherìa | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Marequieto | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Zannaforte | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Arcania | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Salmastra | Presente | Portato nel codice; migration 004 e 005 da applicare | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | 3 nodi quest + 4 vene nascoste (3 indizi per zona) portati nel codice; migration 006 da applicare | Da recuperare | Da verificare | Da recuperare | Da verificare |
| Amargenta | Presente, accesso privato invariato | N/A | Da verificare | Interni 3D collegati: 6 accessi + libro lore città; landmark storici da verificare | Da verificare | Da recuperare | Da verificare | Da verificare | Da recuperare | Da verificare |
## Destinazione aggiuntiva (14ª)

| Destinazione | Stato |
|---|---|
| Arabnite | Base 3D, roster, NPC, barattoli, bustine, album e mercato sono collegati nel codice. Restano da verificare i flussi autenticati e da completare l'audit di dungeon, segreti, musica e interazioni storiche. L'accesso privato resta invariato. |

## Incarichi residenti — incremento del 2 dicembre 2026

- [x] Recuperati testi e regole originali degli undici incarichi dalla PR Draft #62 senza unirla.
- [x] Portati nel modulo condiviso i testi, il target di tre materiali e le regole pure di accettazione, avanzamento, normalizzazione e completamento.
- [x] Collegato il primo residente delle undici città a un dialogo quest 3D e aggiunti tre nodi di raccolta per città (33 ID univoci per sessione).
- [x] Aggiunto il wrapper RPC con allowlist locale per città, azione e nodo.
- [x] Aggiunta la RPC SQL server-authoritative: autentica il membro, verifica sessione attiva/città corrente/nodo consentito e serializza gli aggiornamenti sulla riga sessione.
- [x] Progressione condivisa in adventure_world_sessions.world_state.progression; raccolta idempotente per nodo e contatore quest indipendente dalla spesa materiali.
- [x] I nodi usano il payout originale 1/2 per scoperta e consumano un kit per il bonus +3; la quest avanza sulla quantità guadagnata, anche se i materiali vengono poi spesi.
- [x] Il crafting condiviso converte tre materiali validi in un kit, con cap di tre; le chiavi legacy sconosciute restano intatte.
- [x] Ricompensa incarico: kit fino al limite di tre; oltre il limite, tre materiali della fazione.
- [x] Migration 004 e 005 presenti su main e incluse nella sequenza di porting.
- [ ] Verificare la cronologia migration del progetto Supabase remoto prima di applicare SQL; non presumere che i file presenti su GitHub siano già stati eseguiti. Se 004 manca, applicare 004 e poi 005; se 004 è già presente ma 005 manca, applicare solo 005.
- [ ] Verificare su due account accettazione, raccolta concorrente, realtime, riconnessione e consegna.
- [ ] Portare le scelte e le presentazioni authored delle vene nascoste e la progressione per zona; i nodi quest attuali usano un contatore di scoperta per città.
- [ ] Verificare su Supabase remoto consumo kit, crafting concorrente, inventario condiviso e progressione quest.
- [ ] Eseguire playtest browser autenticato e controllo touch su dispositivo reale.

## Vene nascoste e progressione per zona — incremento del 2 dicembre 2026

- [x] Recuperati dal vecchio Avventura.jsx i quattro nomi di zona e i 33 indizi authored delle undici fazioni.
- [x] Portati quattro nodi di vena per ciascuna delle undici città di fazione: 44 nodi univoci e tre scoperte per nodo.
- [x] Ripristinato il payout originale 1/2 alternato, il consumo del kit con bonus +3 e la progressione della quest residente quando è attiva.
- [x] Ripristinata la scelta safe/deep/skip al secondo indizio; l'estrazione profonda usa un'attesa realtime di due secondi al posto del vecchio costo in azioni/turni.
- [x] Aggiunte RPC server-authoritative con lock di sessione, verifica membro/città, allowlist di città e zone, limiti inventario e scelta pendente condivisa.
- [x] Migration 006 presente su main e dipendente dall'inventario/progressione introdotti da 004 e 005.
- [ ] Verificare la cronologia migration Supabase remota; applicare 006 solo dopo aver confermato 004 e 005.
- [ ] Verificare su due account progressione concorrente, scelta condivisa, riconnessione, kit e aggiornamento della quest.
- [ ] Eseguire playtest browser autenticato e controllo touch su dispositivo reale.

## Prossimo audit storico

Confrontare per ogni città Avventura.jsx, Amargenta3D.jsx, CooperativeCity14.jsx, dati/lore/asset e PR aperte. Portare prima contenuti authored (NPC, dialoghi, quest, landmark, roster, dungeon e minigiochi); non sostituirli con geometrie o testi procedurali se esistono definizioni canoniche.


## Interni delle case e libri di città — audit 2 dicembre 2026

Verifica statica del percorso unificato e del componente `AdventureHouseInterior.jsx`:

- [x] Le 14 destinazioni hanno sei punti di ingresso casa distinti nel catalogo 3D (84 accessi catalogati complessivi).
- [x] Il renderer 3D usa il catalogo condiviso dei sei punti casa; la route unificata apre l'interno tramite l'evento `house`.
- [x] Ogni destinazione ha una palette interna dedicata (14 temi).
- [x] Ogni destinazione conserva un testo authored per il libro di casa: 11 città fazione, Lumequieto, Arabnite e Amargenta.
- [x] Il libro è un'interazione reale nell'interno: avvicinamento alla libreria, lettura del titolo/descrizione/testo e chiusura del pannello.
- [x] Aggiunta suite di regressione `tests/adventure-house-interiors.test.js` per catalogo, palette, 14 voci lore e collegamento alla route.

Limiti da non confondere con un ripristino completo:

- Le sei stanze sono ancora varianti di un set condiviso; non sono sei interni authored differenti per ciascuna città.
- I testi del libro sono contenuti narrativi, non ancora enigmi o minigiochi interattivi.
- Gli arredi, le collisioni, i controlli touch e il ritorno alla città richiedono ancora playtest autenticati su desktop e dispositivo mobile.
- I landmark storici esterni devono essere confrontati uno per uno con le fonti originali; le palette e i punti d'interesse non bastano a certificarli.

Questa passata certifica il collegamento e la copertura del sistema casa/libro nel codice e nei test statici; non certifica un playtest browser, mobile o multiplayer reale.


## Verifica repository e stato migration — 2 dicembre 2026, 21:44

- [x] Verificato che `src/lib/cityxiv/residentQuests.js`, `src/lib/cityxiv/expeditionResources.js`, `src/lib/adventureWorldSession.js` e le migration SQL 004, 005 e 006 sono presenti su `main`.
- [x] Verificato che la suite `tests/cityxiv-resident-quests.test.js` è presente su `main`.
- [x] Verificato che PR #62 resta aperta e non merged; il suo branch non è stato unito.
- [ ] Stato di applicazione remoto delle migration 004–006 non leggibile da GitHub Actions/repository: controllare `supabase_migrations.schema_migrations` nel progetto collegato prima di qualsiasi nuova applicazione.
- [ ] Il componente `AdventureWorldSystems.jsx` è attualmente un placeholder disattivato; non segnare eventi, banchetti o attività cittadine come ripristinati finché non vengono implementati e testati.
- [ ] La ricerca statica del repository non ha individuato moduli/file con nomi espliciti dungeon, puzzle, minigame o treasure. Questo non prova che i contenuti storici non esistano: proseguire l'audit nel vecchio `Avventura.jsx`, nei dati/asset e nella cronologia Git prima di creare contenuti sostitutivi.


## Passata lessicale del sorgente storico Avventura.jsx — 3 dicembre 2026

- Sorgente esaminato su main: `src/pages/Avventura.jsx` (blob `f1c2b707bc8f8a0d10358248ef3e2ef446dcca8a`, 228.878 caratteri).
- Ricerca case-insensitive dei termini `dungeon`, `minigioco`, `minigame`, `scrigno`, `tesoro`, `puzzle`, `enigma`, `negozio`, `mercante`, `musica`: nessuna occorrenza letterale nel file.
- Questo esito **non** dimostra che i relativi contenuti non esistano: possono essere descritti con nomi specifici, incorporati in altri sistemi, caricati da dati/asset o presenti nella cronologia Git. Le caselle dungeon/enigmi/minigiochi e tesori/negozi restano quindi aperte.
- Prossimo audit mirato: analizzare strutture dati e callback di `Avventura.jsx` (NPC, interazioni, oggetti raccoglibili, aree e transizioni), quindi confrontare asset e cronologia precedente alla disattivazione. Non generare sostituti procedurali finché le fonti authored non sono state esaurite.
- Stato validazione del commit `69ef771ba3f4eb2e2d96d8f63b86030cba062ef2`: GitHub Actions run 684 completata con esito `success`; Vercel deployment `dpl_HECrgfrXLrWK3asUZb2hu4cf7Hgb` in stato `READY` su Production. Questo conferma build/deploy, non un playtest autenticato o multiplayer.


## Habitat authored dei Sognatori selvatici — porting 3 dicembre 2026

- [x] Recuperata dal vecchio `Avventura.jsx` la mappa authored dei micro-habitat per 32 Sognatori (29 scene distinte) e gli 11 cataloghi di landmark/lore site di fazione.
- [x] Portato il renderer Canvas originale in `src/lib/legacySognatoreHabitats.js`, mantenendo palette, forme e scene specifiche invece di sostituirle con geometrie procedurali nuove.
- [x] La scena 3D crea una tavola ambientale trasparente sul terreno accanto a ciascun Sognatore selvatico mappato; il dialogo dell'incontro riporta il landmark authored associato.
- [x] Aggiunti test di copertura roster, scene e landmark per impedire regressioni.
- [ ] Verificare visivamente scala, orientamento, trasparenza, rilascio delle CanvasTexture e performance su desktop/mobile; nessun playtest dispositivo è stato eseguito in questa passata.
- [ ] Amargenta e Arabnite mantengono i propri contenuti speciali: non hanno ricevuto habitat di fazione inventati.

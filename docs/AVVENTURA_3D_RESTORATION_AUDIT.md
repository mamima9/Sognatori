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
| Lumequieto | PRESENTE / testato | PRESENTE / testato | N/A | DA AUDITARE | DA AUDITARE | DA AUDITARE | PARZIALE | PARZIALE |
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
| Catalogo di 14 destinazioni e landmark 3D distinti | PRESENTE / testato | ID, landmark e quattro special per città coperti dai test; non equivale al ripristino estetico completo |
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

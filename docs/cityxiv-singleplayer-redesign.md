# City XIV — single-player redesign

## Product goal
Make the expedition fun and legible in solo play before resuming multiplayer work. Preserve the existing world, art, save data and mechanics while redesigning the play loop and presentation.

## Player loop
1. **Explore freely** — movement remains continuous; interactions are contextual.
2. **Discover** — each exploration action reveals an event, clue, place, resource, or encounter; avoid generic action filler.
3. **Choose** — decisions should have trade-offs or a clear purpose.
4. **Resolve** — combat/event screens present clear feedback and satisfying animation.
5. **Reward** — XP, loot, currency, recruitments and/or story progress.
6. **Plan the next move** — the HUD surfaces one primary objective and optional discoveries.

## UI priorities
- Keep the overworld immersive and nearly full-screen.
- Replace dense status text with a compact HUD: party health, resources, action/turn state and one clear objective.
- Use contextual interaction prompts rather than a broad menu of unrelated actions.
- Put secondary systems (team, inventory, journal, map, settings) in separate panels, opened only when needed.
- Add a readable event/quest log with concise entries and meaningful feedback.
- Make mobile controls consistent and avoid blocking the world.

## Gameplay priorities
- First make the 3-action loop meaningful: actions should have distinct purposes, visible consequences and a clear end-of-round transition.
- Exploration should not be an action that merely increments a counter. Introduce encounter/discovery variety and meaningful outcomes.
- Minor fights should offer tactical decisions and readable feedback.
- NPC interactions should have specific purpose, story or rewards, not repetitive generic dialogue.
- Zone advancement should be surfaced as a clear milestone with objective tracking.
- Keep party and character progression central: XP, HP, equipment, abilities, synergies and recruitments.

## Work sequence
### Iteration 1 — UX and clarity
- Audit the current single-player City XIV entry, HUD, action controls and action feedback.
- Define and implement the new compact HUD and contextual interaction layer.
- Establish a consistent visual hierarchy and objective tracker.

### Iteration 2 — Core loop
- Rework the three actions and end-of-round flow.
- Add meaningful discovery and event outcomes.
- Improve feedback, reward presentation and log.

### Iteration 3 — combat
- Improve battle presentation, turn clarity, ability choices and enemy feedback.
- Tune pacing and difficulty.

### Iteration 4 — progression and zone flow
- Add clear quest milestones, rewards and zone transitions.
- Improve party progression and preparation.

### Iteration 5 — playtest
- Run the expedition solo from start through each zone and the boss.
- Fix blockers and balance before multiplayer work resumes.

## Guardrails
- Keep this work on a dedicated branch.
- Do not modify or apply multiplayer migrations as part of the single-player redesign.
- Preserve existing persistence and character data.
- Build/test after each focused iteration; avoid sweeping rewrites.


## Progress update — 1 December 2026

- The overworld now shows a proximity-aware interaction panel instead of a generic prompt. It names the nearest NPC, point of interest, house resident, wild Sognatore, environmental object or door, and displays the matching action (talk, enter, challenge, observe, etc.).
- The mobile interaction button reflects the nearby action. The target resolver follows the interaction priority used by the E-key handler so door/NPC/object overlap is less confusing.
- This is still a UX increment: the three-action expedition economy and deeper discovery outcomes remain the next gameplay milestone.
- GitHub Actions build passed for the implementation commit; live gameplay/runtime playtesting remains pending.


## Progress update — 1 December 2026 (core expedition loop)

- Implemented a persisted **three-action expedition turn** in the overworld. Movement stays free; deliberate interactions (doors, NPCs, points of interest, homes, challengers, wild Sognatori and environmental observation) use one action.
- When no contextual target is nearby, **E · Explore** reveals up to three distinct faction-flavoured clues per zone and records them in the expedition journal.
- Added action-point HUD, discovery count, a journal panel with saved clues and recent actions, and a **Fine turno** control that restores 3 actions and advances the in-game clock by one hour.
- Save data includes turn/action state, discoveries and log entries. GitHub Actions build validation passed for the implementation and documentation commits; runtime gameplay testing remains pending.


## Progress update — 1 December 2026 (expedition checkpoints)

- City XIV now restores the last saved city, player coordinates, in-game time and entry direction for standard expedition maps, so a reload resumes near the last checkpoint rather than restarting at Verdelume's initial spawn.
- Checkpoints are written at most every two seconds during continuous movement and after a 750 ms idle debounce, so walking does not prevent checkpoint updates; the saved position is read from the authoritative movement ref.
- The private Amargenta laboratory is intentionally excluded from this checkpoint path. Legacy saves are merged rather than replaced.
- GitHub Actions build validation passed for the checkpoint implementation; live browser playtesting remains pending.


- Checkpoint follow-up: initialize the entry direction from the save before the checkpoint writer's first run, preventing the first autosave from briefly writing the default north direction over a saved south entry.


## Checkpoint reliability follow-up — 1 December 2026

- Added an immediate checkpoint flush on page suspension/exit and when the browser tab becomes hidden, supplementing the periodic movement checkpoint and idle debounce. The listener reads the current movement ref and the latest expedition snapshot, so a mobile backgrounding or browser exit is less likely to lose the last few seconds of progress.
- Build validation is pending for this follow-up; browser-level close/background playtesting remains required.


## Major gameplay iteration — exploration materials

- Zone exploration now grants faction-themed materials (e.g. Germogli, Braci, Circuiti, Cristalli, Rune) when a clue is catalogued, with a small variable reward per discovery.
- Material totals persist in the existing expedition save; the HUD shows a compact total, while the journal lists the individual material counts.
- This establishes a tangible reward loop for exploration; material spending/crafting and encounter-based reward choices remain future work.
- Source change committed on a focused branch; build/runtime validation is pending.


## Material reward UX and save hardening — 1 December 2026

- The expedition material inventory now normalizes saved entries to non-negative integer counts and ignores invalid array/object shapes, avoiding malformed legacy values affecting the HUD or reward arithmetic.
- Collecting a clue displays a short, faction-material reward badge in the overworld with the amount and location; the feedback is announced accessibly and clears on a timer, with the timer cleaned up on unmount.
- The inventory remains compact in the HUD and fully itemized in the expedition journal.
- Reward feedback is anchored in the lower-left of the world frame, away from the top HUD and journal control, with the time panel on the opposite side.
- Validation for this follow-up is pending CI; live gameplay testing is still required.


## Material crafting — field kits

- A saved field-kit inventory (maximum three) converts any three collected material units into one kit; crafting costs one expedition action.
- The next catalogued clue automatically consumes a kit for a bonus +3 faction materials, making the kit a deliberate conversion of mixed inventory without changing clue caps.
- The expedition journal presents the recipe, stock and unavailable states for insufficient materials, actions or inventory capacity.
- GitHub Actions build #513 passed for this iteration; live browser playtesting remains required.


## Expedition input consistency follow-up — 1 December 2026

- Action points are reserved synchronously through a ref before React state commits, preventing rapid taps from spending against stale action counts; end-turn and restart reset the reservation.
- Zone discovery reads and writes a synchronous discovery snapshot so rapid consecutive exploration records the next clue rather than overwriting the same clue entry.
- Field-kit consumption reads a synchronized kit count; crafting uses a short commit lock to prevent duplicate taps converting the same three materials into multiple kits.
- Material inventory updates use a synchronized snapshot for exploration and crafting, reducing lost updates when reward and crafting inputs arrive close together.
- Static source assertions passed and GitHub Actions build #518 passed for this follow-up; the latest Vercel Preview is READY. Browser gameplay and real-device input timing remain untested.


## Turn transition safety — 1 December 2026

- The end-turn control now reserves the transition synchronously and disables itself while the turn update commits, preventing duplicate turn/hour/action resets from rapid repeated taps.
- The lock is released on the committed turn change and explicitly cleared by the new-trip reset path; the control gives a compact pending visual state and an accessible label.
- This is a targeted input guard, not a browser gameplay test; the latest commit must pass CI before validation is considered complete.


## Crafting clarity — 1 December 2026

- The expedition journal now previews the exact three material units that the field-kit recipe will consume, following the same deterministic inventory-order rule used by crafting.
- The preview reports shortages instead of implying a complete recipe when fewer than three units are available, making the resource trade-off visible before the action is spent.
- The crafting operation and journal preview share the same consumption helper so the displayed recipe cannot drift from the actual deduction logic.
- GitHub Actions build #521 passed for the preceding PR head; this preview change is pending CI and preview validation.


## Checkpoint persistence for exploration rewards — 1 December 2026

- The checkpoint and page-background/exit flush now also write the synchronized discovery, material and field-kit refs, along with the action count, rather than relying solely on a later React save effect.
- This closes a narrow unload/background timing window in which a just-earned clue or resource could be missing from the last checkpoint snapshot.
- Source assertions confirmed both checkpoint writers include the synchronized resource snapshots. Browser reload/background testing remains pending.


## Turn-transition input guard — 1 December 2026

- Expedition actions now refuse input during the synchronous end-turn commit window, preventing a newly replenished action from being spent against the previous turn's context before React finishes committing the transition.
- The turn counter is mirrored synchronously and the checkpoint exit flush reads that ref, reducing the chance of saving a stale turn number when the page is suspended immediately after ending a turn.
- Static source checks cover the guard, synchronous counter update, restart reset and checkpoint ref. Browser-level rapid-input/background testing remains outstanding.


## Field-kit economy tuning — 1 December 2026

- Rebalanced the field kit from a +1 to a +3 faction-material bonus on the next catalogued clue. Since crafting consumes three mixed inventory units and one action, the kit now acts as a deliberate material conversion into the active city's faction resource instead of an inefficient net loss.
- The bonus is defined once and shown consistently in the reward calculation, toast, and journal description. Existing saved kit counts remain compatible; no save migration is needed.
- Static source checks for the constant, reward arithmetic and visible labels are planned after the commit; browser playtesting remains required.


## Environmental exploration choice — 1 December 2026

- The second catalogued clue in each zone now opens a compact, responsive **Hidden Vein** event panel.
- The player can take a safe sample for **+1 faction material without an extra action**, invest one additional expedition action to dig deeper for **+3**, or leave the vein untouched.
- The event reward updates the synchronized material inventory and the reward toast; the deeper option is logged as an action and is disabled when action points are unavailable.
- The choice is transient and does not change the existing clue cap or checkpoint/save schema. Static source checks were performed for the trigger, synchronized reward update, action gate, event lock and modal wiring; browser playtesting remains required.


## Environmental event input isolation — 1 December 2026

- The overworld loop pauses movement while the Hidden Vein choice is open; keyboard inputs are ignored and interaction is gated until the event is resolved.
- Held movement keys are cleared when the panel opens and closes, preventing movement from carrying through a modal choice.
- Static source checks passed for the game-loop pause, keyboard suppression, interaction gate and held-key reset. Runtime playtesting remains required.


## Hidden Vein persistence follow-up — 2 December 2026

- An unresolved Hidden Vein choice is now saved with the expedition snapshot and restored on reload, so the second clue cannot permanently consume its reward decision if the browser is closed or backgrounded before the modal is answered.
- The saved choice is validated against the standard expedition map and its city/zone/material fields; the private Amargenta lab is excluded from this event. The pending event carries its map ID and player position, so reload restores the choice in the correct location; stale or malformed data is discarded.
- Page-hide, periodic checkpoint and normal save writers include the pending event snapshot. Starting a new expedition clears the pending event.
- Source-level checks cover persistence in all four snapshot paths, restore validation, map matching and reset behavior. Browser reload/background testing remains a runtime validation step.


## Hidden Vein choice safety and keyboard UX — 2 December 2026

- The pending event is now validated as one complete snapshot before it can select the restored city or player position. City/map identity, faction-material name, non-empty zone, positive turn number and finite in-bounds coordinates must all match; malformed pending data is discarded without redirecting the expedition to a different map.
- The environmental choice now moves keyboard focus into the dialog, traps Tab/Shift+Tab within its three decisions, restores focus after resolution and keeps Escape from silently discarding a required choice.
- While the choice is open, movement and interaction keys remain suppressed, but Tab, Enter and Space are available for accessible dialog navigation and selection.
- Fine turno is disabled and guarded while the event is pending, preventing a player from refreshing the three-action budget behind the modal before choosing the free sample, paid deep dig or leave option.
- Safe-sample and leave decisions are now recorded in the expedition journal alongside the paid deep-dig action, so all three outcomes have an auditable history.
- Static source assertions: **10/10 PASS** (shared restore validator, coordinate bounds, focus entry, Tab loop, keyboard gameplay-key isolation, turn guard, disabled turn control, safe/skip journal entries, dialog semantics and movement/interaction disabling).
- GitHub Actions build **#534** for code commit `f7a8038c6d3c252eb42d0bd405ea1d1f9c227474`: **PASS** (dependency installation and Vite application build).
- Vercel automatic PR Preview for that code commit: **READY**. No production deployment was initiated.
- Browser keyboard operation, save/reload runtime behavior and real-device mobile touch playtesting remain outstanding.

## Pending event faction consistency — 2 December 2026

- Centralized the faction-to-material mapping used by exploration rewards and pending Hidden Vein restore validation, removing two independently maintained lists.
- A saved environmental event is now accepted only when its material matches the faction of its validated standard expedition map. A stale or malformed cross-faction payload is discarded rather than granting the wrong city's resource.
- No save-schema change is required; valid existing pending events retain the same shape and values.
- Source assertions cover the shared mapping, exploration reward lookup and faction-specific restore check. CI and Preview validation for this follow-up are pending.


## Hidden Vein restore integrity — 2 December 2026

- Pending-event restore now requires evidence of the triggering second clue in the same saved expedition: matching map/city/zone, at least two valid clue strings, a matching discovery turn, and the same current expedition turn.
- Unknown faction mappings and missing/oversized clue pools are rejected instead of falling back to a generic material. Existing coordinate bounds and faction-material matching remain enforced.
- Static source assertions: **6/6 PASS** for unknown-faction rejection, second-clue evidence, city/zone matching, turn consistency, clue-entry validation and coordinate bounds.
- GitHub Actions build and Vercel Preview for the new code commit are pending. Browser reload, tampered-save and mobile interaction testing remain outstanding.
- PR #61 remains a draft and unmerged; no production deployment.


## Expedition journal input isolation — 2 December 2026

- The shared overworld interaction handler now ignores keyboard/touch interaction requests while the expedition journal is open, so pressing E behind the inventory/log panel cannot spend an action or trigger an unseen NPC/door interaction.
- The guard is in the common interaction handler used by the keyboard ref, preserving the journal's own crafting controls.
- Static source assertion: **1/1 PASS**. Build and Preview validation for this follow-up are pending; browser interaction testing remains outstanding.

## Hidden Vein restore and focus-trap hardening — 2 December 2026

- Pending-event restore now accepts only one of the four authored expedition zones and requires the saved discovery to contain exactly the first two authored clues for that faction. Non-empty but fabricated, duplicated, reordered or over-advanced clue arrays can no longer satisfy the event's second-clue evidence check.
- The event dialog focus trap now recovers if focus is moved outside the modal programmatically: Tab returns focus to the first decision and Shift+Tab to the last, while the existing boundary wrapping remains in place.
- Static source assertions: **5/5 PASS** (zone whitelist, exact two-clue count, authored clue-prefix comparison, focus-escape detection and bidirectional recovery).
- GitHub Actions and the Vercel Preview for this code follow-up are pending. Browser keyboard, mobile touch and save/reload playtesting remain outstanding.
- PR #61 remains a draft and unmerged; main and production deployment are untouched.


## Expedition resource regression suite — 2 December 2026

- Extracted the field-kit recipe, faction-material map, Hidden Vein choice contract and pending-event restore validator into a pure module so the gameplay rules can be tested independently of the React scene.
- Added Node's built-in `node:test` regression suite for valid/invalid saved events, exact authored clue evidence, faction/material consistency, coordinate bounds, deterministic kit consumption, shortages and the three allowed event choices.
- The application build now runs the focused regression suite before Vite compilation. This makes the save-integrity and action/reward rules part of every GitHub Actions and Vercel Preview build, without adding a test dependency.
- Unknown faction data now stops exploration with a clear message instead of silently falling back to Natura clues or a generic material.
- Invalid environmental choice values are ignored; only the safe sample, paid deep dig and leave outcomes are accepted.


## Field-kit ingredient integrity — 2 December 2026

- Crafting now consumes only the eleven materials explicitly assigned to standard City XIV factions. Unknown legacy entries (including the former generic fallback resource) remain in the saved bag but cannot accidentally pay for a field kit.
- Inventory normalization rejects boolean, null, empty and non-numeric counts while retaining valid non-negative numeric values and numeric strings from older saves.
- Recipe preview, button availability and the crafting handler now use the same validated recipe result. A failed/insufficient recipe is rejected before an expedition action is spent.
- Prototype-like legacy keys such as `__proto__` and `constructor` are preserved as inert own properties rather than being treated as resources or changing the output object's prototype.
- Added regression coverage for legacy resources, malformed counts, prototype-like keys and shared UI/handler eligibility.
- CI and Preview validation for this follow-up are pending.


## Checkpoint-safe expedition journal — 2 December 2026

- Expedition action and Hidden Vein decision entries now update a synchronous journal ref before React schedules the visible state update.
- Both the periodic movement checkpoint and page-hide/background flush persist that authoritative journal snapshot alongside action points, discoveries, materials, kits and any pending environmental choice. This closes a narrow exit window where the reward/action could be saved while its journal entry was still waiting for a React effect.
- Added regression coverage for newest-first ordering, the 24-entry history cap, immutability of the previous history and recovery from malformed legacy log values.
- Runtime browser reload/background testing remains outstanding; CI validates the pure journal helper and application build.


## Synchronous expedition clock checkpoints — 2 December 2026

- The in-game clock now has an authoritative ref updated by the animation loop, end-turn action and new-trip reset before React commits the visible time state.
- Both checkpoint paths persist that ref; the periodic writer also reads the synchronized turn ref. This prevents a background/exit checkpoint from recording the previous hour or turn when suspension happens immediately after a turn transition.
- Added regression coverage for fractional clock advancement, midnight rollover, reverse wrapping and invalid input.
- Browser suspension timing remains a runtime playtest item; CI covers the pure clock arithmetic and application build.


- Exit/background flush follow-up: the page-hide writer reads the authoritative clock ref at the instant of suspension, rather than a render-time snapshot, so a frame update immediately before suspension is retained even if React has not committed another render.

## Journal reward and action transparency — 2 December 2026

- Extracted the alternating clue payout and one-use field-kit bonus into a pure `getExpeditionClueReward` helper. The exploration handler now calculates the reward before reserving the action, then records the clue and exact material payout in one journal entry.
- Journal action metadata now shows the remaining action points after paid actions; free Hidden Vein choices show the unchanged action budget, and each new turn records its three-action reset and +1 in-game hour.
- The action log reads the synchronized turn ref, preventing a just-committed turn transition from being labeled with the previous turn.
- Added regression coverage for first/second/third clue payouts, one-use kit bonus, and invalid discovery/kit inputs. The build continues to run the Node regression suite before Vite compilation.
- Browser journal readability, save/reload behavior and real-device mobile layout remain runtime playtest items.

## Animation-loop clock performance — 2 December 2026

- The expedition clock keeps full precision in its authoritative ref on every animation frame, but React's visible `HH:MM` state now updates only when the displayed minute changes. The canvas loop reads the live clock ref for the day/night overlay and city-special animation, so visual time continues smoothly without using React state as a frame clock.
- The canvas loop no longer tears down and recreates its `requestAnimationFrame` chain on every clock tick. Time-dependent NPC snapshots are exposed through a synchronized ref, and the checkpoint effect no longer re-registers solely because the display minute changed.
- Added regression coverage for same-minute frames, minute boundaries, midnight rollover and invalid clock values.
- Runtime frame-rate profiling and mobile-device testing remain outstanding; CI verifies the pure minute-boundary rule and production build.

## Stable overworld render loop — 2 December 2026

- Removed player-position and derived-zone state from the canvas animation effect dependencies. The renderer already reads the authoritative movement ref; it now reads the latest zone label through a synchronized ref as well.
- The canvas `requestAnimationFrame` chain therefore remains mounted while the player walks instead of being cancelled and recreated on every movement-state render. NPC snapshots and the clock are also read through refs, while React state continues to update the visible HUD/context at its normal cadence.
- This is a structural performance correction to the overworld loop; real-device frame-time profiling and touch movement testing are still required.



## Saved journal compatibility and render safety — 2 December 2026

- The expedition journal now normalizes legacy rows before they enter React state. Nulls, primitives, arrays and rows without a valid action label are discarded; display fields on retained rows are constrained to bounded plain-text values with safe fallbacks.
- Turn and remaining-action values are range-checked, timestamps are accepted only as positive finite numbers, and detail text is length-limited. Newest-first append also normalizes the existing history so malformed rows cannot remain in the visible 10-entry journal window.
- Added regression coverage for malformed row shapes and object/array values in display fields. This protects older or manually edited local saves from a journal render crash without deleting valid historical entries.
- Build validation is pending for this commit sequence; browser rendering against a deliberately edited localStorage save remains a manual follow-up.

Al momento di questa nota PR #61 era ancora una draft; è stato successivamente unito in main con commit 06894b59aa884c4d298b42a6f0a0ee4a4cbb7948. Il nuovo lavoro resta separato e non viene distribuito in produzione.


### Validation result — latest journal safety revision

- GitHub Actions run **#46836392804** for head `235c858cf4683c4b4ef55f757ccb84aa8b306639`: **PASS**.
- Node regression suite: **20/20 passed**, 0 failed; Vite production build completed successfully (2,137 modules transformed).
- The failing first pass exposed a test expectation that still treated a malformed row without a valid action label as a retained journal entry. The normalizer now discards such rows, and the corrected suite verifies both safe fallbacks on retained rows and rejection of invalid action labels.
- Vercel Preview for this head: **SUCCESS**.
- Manual browser verification using a deliberately edited localStorage journal and real-device mobile testing remain outstanding.

Al momento di questa nota PR #61 era ancora una draft; è stato successivamente unito in main con commit 06894b59aa884c4d298b42a6f0a0ee4a4cbb7948. Il nuovo lavoro resta separato e non viene distribuito in produzione.


## Expedition discovery save hardening — 2 December 2026

- Added `normalizeExpeditionDiscoveries` to sanitize saved discovery records before the overworld and journal consume them. Malformed containers, null/array rows, unknown maps, mismatched city/zone keys and non-authored clue sequences are rejected.
- Valid discovery progress is preserved only as a contiguous prefix of the active faction's authored clue list. Fabricated, duplicated, reordered or extra clues cannot advance the discovery index; impossible future `lastTurn` values are omitted so they cannot validate a pending environmental event.
- The journal renderer also filters malformed record shapes and renders only array-backed clue lists, preventing a corrupted local save from crashing the journal.
- Added five Node regression tests for valid legacy progress, malformed containers/rows, city/key mismatches, fabricated clue sequences and future turn metadata.
- Browser testing with deliberately edited localStorage and mobile touch playtesting remain outstanding.

Al momento di questa nota PR #61 era ancora una draft; è stato successivamente unito in main con commit 06894b59aa884c4d298b42a6f0a0ee4a4cbb7948. Il nuovo lavoro resta separato e non viene distribuito in produzione.


## Faction-authored environmental discovery presentation — 2 December 2026

- The second-clue event now has a distinct authored identity for each of the eleven standard factions: title, sigil, accent color and narrative description. The safe sample, deeper extraction and leave choices keep the same tested action/reward economy, while the event panel takes its visual accent from the active faction.
- Pending-event snapshots now carry the faction explicitly. Older valid saves without that field remain compatible; if a saved faction is present but disagrees with the validated map, the event is rejected.
- Saved discovery records are now checked against the four authored expedition zones as well as the faction clue catalog, so arbitrary zone names cannot appear as restored progress in the journal.
- Added regression coverage for all eleven distinct event presentations, faction mismatch rejection and unknown-zone discovery records. PR #61 was subsequently validated on main: 27/27 Node tests passed and the Vite production build succeeded.
- Browser playtesting, edited-localStorage reload checks and real-device mobile/touch verification remain outstanding.

Al momento di questa nota PR #61 era ancora una draft; è stato successivamente unito in main con commit 06894b59aa884c4d298b42a6f0a0ee4a4cbb7948. Il nuovo lavoro resta separato e non viene distribuito in produzione.

## Incarichi dei residenti — 2 dicembre 2026

- Ogni città standard offre una richiesta secondaria unica affidata al primo residente esterno; le undici fazioni hanno titolo, contesto e testo di completamento dedicati.
- Accettare la richiesta usa una sola azione **Parla**. L'obiettivo è raccogliere 3 materiali della fazione nella città che ha assegnato l'incarico e tornare dallo stesso residente; esplorazione e scelte della Vena nascosta aggiornano il contatore, mentre crafting e consumo dei materiali non cancellano il progresso.
- La richiesta è una tantum per città. Alla consegna si ottiene un kit da campo; se il limite di 3 kit è già raggiunto, la ricompensa alternativa è +3 materiali della città.
- Stato e progresso sono normalizzati e salvati nel normale salvataggio, nei checkpoint periodici e nel flush page-hide. Il marker pixel-art sopra il residente distingue una richiesta disponibile (?) da una pronta per la consegna (!); HUD e Diario mostrano il progresso.
- Il dialogo offre Accetta / Non ora, spiega obiettivo e ricompensa, registra accettazione e completamento nel Diario e blocca movimento da tastiera/touch finché resta aperto.
- Aggiunta una suite Node dedicata per le undici richieste, accettazione una tantum, progressione solo per città/materiale corretto, cap a 3, completamento, restore malformato e chiavi/fazioni prototype-like.
- Il lavoro è su un branch separato da main; PR #61 è già stato unito in main con commit 06894b59aa884c4d298b42a6f0a0ee4a4cbb7948. Nessun merge o deploy di questo nuovo lavoro.
- Validazione sul codice del commit 513513f: GitHub Actions run #581 PASS; Vercel Preview READY; 35/35 test Node superati e build Vite completata con 2.138 moduli trasformati. La route /avventura restituisce HTTP 200 e il bundle contiene i testi/UI dei nuovi incarichi, inclusi dialogo e focus trap.
- Restano da eseguire il playtest interattivo in browser, la prova reale di salvataggio/ripristino e il test touch su dispositivo. La risposta HTTP 200 verifica l'app shell, non il flusso di gioco autenticato.

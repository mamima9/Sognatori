/**
 * Contenuti narrativi recuperati dal vecchio AdventureWorldSystems.jsx.
 *
 * Sono dati authored, non un sistema attivo: il componente storico salvava
 * scelte/eventi/segreti soltanto in localStorage. Prima di mostrarli in Avventura
 * 3D vanno collegati a progressione condivisa e validazione server-side.
 */
export const LEGACY_CITY_CHOICE_QUESTS = Object.freeze([
  Object.freeze({ cityId: "demone", title: "La brace smarrita", description: "Trova la scintilla spenta vicino alle rovine e scegli se custodirla o restituirla alla forgia.", choices: ["Custodisci la scintilla", "Restituisci la scintilla"] }),
  Object.freeze({ cityId: "robot", title: "Memoria corrotta", description: "Un terminale ha perso un ricordo. Decidi se ripararlo o lasciarlo riposare.", choices: ["Ripara il terminale", "Rispetta il silenzio"] }),
  Object.freeze({ cityId: "natura", title: "La radice ferita", description: "Una radice antica sta soffocando il sentiero. Puoi curarla o liberare spazio per i viandanti.", choices: ["Cura la radice", "Apri il sentiero"] }),
  Object.freeze({ cityId: "nuvola", title: "La vela spezzata", description: "Una vela è bloccata su una terrazza. Scegli se ripararla o usarla per segnalare una rotta nuova.", choices: ["Ripara la vela", "Traccia una nuova rotta"] }),
  Object.freeze({ cityId: "umano", title: "Una promessa al mercato", description: "Due abitanti litigano per uno scambio. Puoi mediare o sostenere chi ha meno risorse.", choices: ["Media tra i due", "Aiuta chi è in difficoltà"] }),
  Object.freeze({ cityId: "luce", title: "Lo specchio opaco", description: "Lo Specchio dell'Alba non riflette più le scelte. Decidi se pulirlo o coprirlo per proteggerlo.", choices: ["Pulisci lo specchio", "Proteggi lo specchio"] }),
  Object.freeze({ cityId: "dolce", title: "Il giardino senza profumo", description: "Un'aiuola ha perso il suo aroma. Puoi condividere i semi o conservare l'ultimo fiore.", choices: ["Condividi i semi", "Conserva il fiore"] }),
  Object.freeze({ cityId: "marino", title: "Il relitto sommerso", description: "Un relitto custodisce una storia. Scegli se recuperare il diario o lasciarlo al mare.", choices: ["Recupera il diario", "Lascia il diario al mare"] }),
  Object.freeze({ cityId: "orso", title: "Il rifugio aperto", description: "Un viandante cerca riparo. Puoi accompagnarlo o rinforzare prima il rifugio.", choices: ["Accompagna il viandante", "Rinforza il rifugio"] }),
  Object.freeze({ cityId: "mago", title: "La pagina impossibile", description: "Una pagina cambia testo a ogni lettura. Decidi se copiarla o aggiungere una domanda.", choices: ["Copia la pagina", "Aggiungi una domanda"] }),
  Object.freeze({ cityId: "salato", title: "Due acque", description: "Una sorgente dolce e una salata si stanno mescolando. Scegli come preservare entrambe.", choices: ["Separa le correnti", "Crea un canale comune"] }),
]);

export const LEGACY_WORLD_EVENTS = Object.freeze([
  Object.freeze({ id: "meteor", title: "Pioggia di stelle", text: "Frammenti luminosi attraversano il cielo. Un bagliore resta visibile per poco: esplora la zona prima che svanisca.", night: true }),
  Object.freeze({ id: "merchant", title: "Mercante itinerante", text: "Un mercante ha allestito un piccolo banco in città. Le sue storie rivelano un passaggio dimenticato.", night: false }),
  Object.freeze({ id: "wind", title: "Vento anomalo", text: "Una corrente insolita attraversa la città e porta con sé una voce proveniente da un luogo lontano.", night: false }),
  Object.freeze({ id: "echo", title: "Eco notturna", text: "Dopo il tramonto una voce ripete il nome di un Sognatore. Le tracce conducono a un segreto.", night: true }),
  Object.freeze({ id: "festival", title: "Festa di fazione", text: "Gli abitanti si ritrovano nella piazza. Ascoltare le loro storie svela un frammento di lore.", night: false }),
]);

export const LEGACY_SECRET_HINTS = Object.freeze([
  "Quando la città tace, cerca il simbolo che non proietta ombra.",
  "Una parete con tre segni diversi nasconde una stanza dimenticata.",
  "Segui il sentiero che termina dove la mappa sembra vuota.",
  "Il passaggio appare soltanto dopo aver aiutato gli abitanti.",
  "La luce della notte rivela incisioni invisibili al mattino.",
  "Una sorgente nascosta custodisce un ricordo antico.",
  "Il vecchio ponte conduce a qualcosa che non compare sulle mappe.",
  "Le conchiglie disposte in cerchio indicano un ingresso sommerso.",
  "Sotto il rifugio più antico si sente un battito.",
  "Una runa incompleta indica la strada per una camera segreta.",
  "Due minerali opposti, posati insieme, aprono un varco.",
]);

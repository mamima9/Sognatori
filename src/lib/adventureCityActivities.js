/**
 * Una prova breve, distinta per ciascuna delle quattordici città.
 * La risposta corretta è verificata nuovamente dalla RPC, non dal client.
 */
export const ADVENTURE_CITY_ACTIVITIES = Object.freeze({
  lumequieto: Object.freeze({ id:"lantern-keeper", title:"La luce del sentiero", prompt:"Una lanterna si è spenta al bivio del Bosco dei Sussurri. Come la riaccendi senza disperdere la luce?", choices:["Soffi sulla fiamma finché si spegne","Allinei lo stoppino e proteggi la fiamma dal vento","Versi acqua nella lanterna"], answer:1 }),
  demone: Object.freeze({ id:"first-spark", title:"La Prima Scintilla", prompt:"La forgia di Braciombra perde calore. Quale gesto mantiene viva la brace senza consumarla?", choices:["Regoli il mantice e aggiungi carbone poco alla volta","Copri la fornace con pietre fredde","Spegni tutte le braci"], answer:0 }),
  robot: Object.freeze({ id:"prime-core", title:"Il Nucleo di Memoria", prompt:"Il Nucleo riceve impulsi fuori ordine. Quale sequenza ristabilisce il circuito?", choices:["Rosso, rosso, blu","Blu, verde, blu","Verde, blu, rosso"], answer:2 }),
  natura: Object.freeze({ id:"great-seed", title:"Il Grande Seme", prompt:"Le radici del Grande Seme hanno sete. Come riporti l'acqua senza danneggiarle?", choices:["Scavi un canale superficiale lungo le radici","Strappi le radici più grandi","Allaghi il tronco"], answer:0 }),
  nuvola: Object.freeze({ id:"great-wind-bell", title:"La Campana delle Correnti", prompt:"La campana celeste non suona perché il vento cambia direzione. Cosa fai?", choices:["Blocchi tutte le pale","Segui la corrente laterale e orienti la vela","Appesantisci la campana"], answer:1 }),
  umano: Object.freeze({ id:"possibility-theatre", title:"Il Teatro delle Possibilità", prompt:"Le maschere del teatro mostrano tre finali. Quale scelta lascia aperta una nuova possibilità?", choices:["Scegliere prima di ascoltare gli attori","Nascondere tutte le maschere","Ascoltare ogni voce e poi decidere insieme"], answer:2 }),
  luce: Object.freeze({ id:"dawn-obelisk", title:"L'Obelisco dell'Alba", prompt:"I sette raggi non si incontrano più al centro dell'obelisco. Come li riallinei?", choices:["Orienti gli specchi verso la stessa sorgente","Giri gli specchi lontano dal sole","Copri il prisma"], answer:0 }),
  dolce: Object.freeze({ id:"sugar-heart", title:"Il Cuore di Zucchero", prompt:"Il giardino delle caramelle sta perdendo colore. Quale cura lo aiuta a rifiorire?", choices:["Raccogli tutti i germogli","Mescoli acqua e sciroppo nelle dosi giuste","Ricopri i fiori di sale"], answer:1 }),
  marino: Object.freeze({ id:"tide-fountain", title:"La Fontana delle Maree", prompt:"La fontana sale e scende fuori ritmo. Quando apri la valvola?", choices:["Durante il picco della marea","Quando il bacino è completamente asciutto","All'inizio della corrente di ritorno"], answer:2 }),
  orso: Object.freeze({ id:"claw-monument", title:"Il Monumento degli Artigli", prompt:"Il sentiero di montagna è bloccato da una frana. Come apri un passaggio sicuro?", choices:["Rimuovi prima le pietre instabili dall'alto","Spingi tutte le rocce insieme","Scavi sotto il masso più grande"], answer:0 }),
  mago: Object.freeze({ id:"ether-gate", title:"Il Varco dell'Etere", prompt:"Il varco runico si accende soltanto quando i simboli sono in equilibrio. Quale ordine scegli?", choices:["Fuoco, ombra, fuoco","Simbolo, pausa, simbolo speculare","Tutti i simboli insieme"], answer:1 }),
  salato: Object.freeze({ id:"salt-cathedral", title:"La Cattedrale di Sale", prompt:"Un cristallo si è opacizzato. Come ne recuperi la trasparenza?", choices:["Lo colpisci con un martello","Lo immergi nel fango","Lo pulisci con acqua dolce e un panno morbido"], answer:2 }),
  arabnite: Object.freeze({ id:"jar-gallery", title:"La Galleria dei Barattoli", prompt:"Gunvallo ha disposto i barattoli su tre file. Qual è il tiro più sicuro?", choices:["Miri al bersaglio libero, controllando che dietro non ci sia nessuno","Tiri alla cieca verso la folla","Colpisci il barattolo più vicino ai passanti"], answer:0 }),
  amargenta: Object.freeze({ id:"coffee-roastery", title:"La Tostatura Perfetta", prompt:"I chicchi di Amargenta devono sviluppare aroma senza bruciarsi. Come procedi?", choices:["Aumenti subito al massimo il calore","Tosti lentamente e mescoli per uniformare il calore","Lasci i chicchi fermi sopra la fiamma"], answer:1 }),
});

export function getAdventureCityActivity(cityId) {
  return typeof cityId === "string" ? ADVENTURE_CITY_ACTIVITIES[cityId] || null : null;
}

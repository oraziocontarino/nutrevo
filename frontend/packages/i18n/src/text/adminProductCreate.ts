/**
 * Censire un prodotto a mano, dal pannello.
 *
 * Chi lo fa gira i negozi con un telefono in mano, quindi le frasi sono corte e dicono
 * che cosa è successo, non come. Un rifiuto dice che cosa manca; un prodotto già a
 * catalogo non è un errore, è un'informazione.
 */
export const adminProductCreate = {
  title: "Censisci un prodotto",
  entry: "Censisci un prodotto",
  entryDescription:
    "Hai davanti una scatola o la pagina di un negozio: scrivila qui e la prossima scansione di quel codice risponde subito.",
  description:
    "Scrivi quello che l'etichetta dice davvero. Il voto che vedi si calcola mentre scrivi: è quello che avrà il prodotto.",

  /** La scorciatoia: si incolla l'indirizzo e il modulo si compila da sé. */
  addressTitle: "Parti da un indirizzo",
  addressDescription:
    "Incolla l'indirizzo della pagina del prodotto: il modulo si compila con quello che c'è scritto. Non viene salvato niente finché non lo decidi tu.",
  /** Al posto della scorciatoia, dove le pagine non si possono leggere: nessun campo. */
  addressOff:
    "Qui non si possono leggere le pagine dei negozi: compila il modulo a mano.",
  addressLabel: "Indirizzo della pagina",
  addressPlaceholder: "https://…",
  addressRead: "Leggi la pagina",
  addressReading: "Lettura della pagina in corso",
  addressFilled:
    "Ho letto la pagina e compilato il modulo. Controlla ogni campo e correggi quello che non torna: non è stato salvato niente.",
  addressFailures: {
    unreadable: "Non sono riuscito a leggere quella pagina.",
    no_composition:
      "In quella pagina non ho trovato la composizione del prodotto.",
    not_pet_food: "Quella pagina non parla di cibo per cani o gatti.",
    no_product: "Da quella pagina non sono riuscito a ricavare un prodotto.",
    unavailable:
      "Qui la lettura delle pagine non è attiva: compila il modulo a mano.",
    offline: "Non riesco a raggiungere il servizio: riprova fra poco.",
  },

  /** La bozza che sopravvive a una telefonata. */
  restoredTitle: "Ho ripreso la bozza che avevi lasciato",
  restoredDescription:
    "Quello che avevi scritto è ancora qui. Si salva da sé mentre scrivi.",
  discardDraft: "Ricomincia da zero",

  /** Da dove vengono i dati: obbligatorio, e senza non si salva. */
  sourceTitle: "Da dove vengono i dati",
  sourceDescription:
    "Dichiara dove hai letto questa ricetta: fra sei mesi sarà l'unico modo di sapere se era vera.",
  sourceModeLabel: "Dove l'hai letta",
  sourceOnline: "In un negozio online",
  sourceShop: "In un negozio fisico",
  sourceUrlLabel: "Indirizzo della fonte",
  shopNameLabel: "Nome del negozio e dove",
  shopDayLabel: "Giorno (AAAA-MM-GG)",

  barcodeHelp:
    "Le cifre stampate sotto il codice a barre. Controllo l'ultima cifra prima di salvare. Lascia vuoto se la scatola non ne ha.",
  barcodeBadDigit:
    "L'ultima cifra non torna: ricontrolla il numero sotto il codice a barre e riscrivilo.",
  sourceUrlInvalid:
    "Scrivi l'indirizzo completo della pagina, con https:// davanti.",
  targetsTitle: "Dichiarazioni in etichetta",
  targetsDescription: "Segna solo quello che la confezione dichiara davvero.",

  constituentsDescription: "Valori per 100 g, come sono stampati.",
  proteinLabel: "Proteine (%)",
  fatLabel: "Grassi (%)",
  fibreLabel: "Fibre (%)",
  ashLabel: "Ceneri (%)",
  moistureLabel: "Umidità (%)",
  energyLabel: "Energia (kcal per 100 g)",

  /** Il voto, prima di salvare. */
  previewTitle: "Il voto che stai creando",
  previewDescription:
    "Calcolato qui con lo stesso motore del server: cambia un ingrediente e il voto si muove.",
  previewMissing: "Il voto compare appena scrivi il primo ingrediente.",

  save: "Censisci il prodotto",

  /** Il cancello: non si aggira, si dice che cosa manca. */
  gateTitle: "Non sembra cibo per cani o gatti",
  gateDescription:
    "Il prodotto non è stato salvato. Aggiungi i costituenti analitici, proteine e grassi almeno, e gli ingredienti come li stampa l'etichetta, nell'ordine.",

  /** Un prodotto già a catalogo non è un errore. */
  duplicateTitle: "Questo prodotto è già a catalogo",
  duplicateByBarcode: "Ha lo stesso codice a barre.",
  duplicateByName: "Ha la stessa marca e lo stesso nome.",
  duplicateKept: "Quello che hai scritto è ancora qui.",
  duplicateOpen: "Aprilo per correggerlo",

  createdTitle: "Prodotto censito",
  createdDescription:
    "È a catalogo con la sua valutazione. Alla prossima scansione di questo codice risponde subito.",
  createdOpen: "Apri la scheda",
  createdAnother: "Censisci un altro prodotto",
} as const;

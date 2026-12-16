/**
 * Reporting a product, and what an administrator does with the report.
 *
 * **Niente qui promette un intervento.** Chi segnala deve sapere che qualcuno
 * leggerà, non che il prodotto verrà corretto: `sentDescription` dice esattamente
 * quello e si ferma lì. È la regola di `CLAUDE.md` — non dire mai una cosa che non
 * è successa — applicata al futuro: una segnalazione letta è un fatto, un prodotto
 * corretto è una speranza, e scriverla come una promessa è una bugia che si scopre
 * fra due settimane.
 *
 * Queste parole le leggono **entrambe** le applicazioni. Il pannello di
 * amministrazione non è più solo web (CLAUDE.md, «Le superfici»): sul telefono si
 * entra dalla schermata Profilo, e le frasi sono le stesse.
 */

/** «Questo prodotto è sbagliato», dalla scheda. */
export const productReport = {
  trigger: "Segnala un errore nel prodotto",
  dialogTitle: "Segnala un errore nel prodotto",
  description:
    "Dicci che cosa non torna nei dati di questo prodotto: la composizione, i valori dichiarati, la marca. Per contestare il voto usa invece «Segnala un problema con la valutazione».",
  commentLabel: "Che cosa c'è di sbagliato",
  commentPlaceholder:
    "Per esempio: la composizione stampata sul sacco da 12 kg è diversa da quella mostrata qui.",
  submit: "Invia la segnalazione",
  submitting: "Invio in corso",
  sentTitle: "Segnalazione ricevuta",
  /*
   * Due fatti e nessuna promessa: è arrivata, e qualcuno la leggerà. Non dice
   * «la correggeremo», non dice quando, e non dice che ci sarà una risposta.
   */
  sentDescription:
    "Grazie: la segnalazione è arrivata e un amministratore la leggerà.",
  alreadyTitle: "L'avevi già segnalato",
  alreadyDescription:
    "C'è già una tua segnalazione aperta su questo prodotto: aspetta che venga letta prima di mandarne un'altra.",
} as const;

/** La coda delle segnalazioni, dentro il pannello. */
export const adminReports = {
  tabLabel: "Segnalazioni",
  queueLabel: "Segnalazioni sui prodotti",
  description:
    "Le segnalazioni su un prodotto. Una segnalazione non cambia niente da sola: leggila, poi correggi o ritira il prodotto, oppure chiudila senza accoglierla.",
  filterLabel: "Mostra",
  filterAll: "Tutte",
  emptyTitle: "Nessuna segnalazione",
  emptyDescription: "Non c'è niente da leggere in questo stato.",
  loading: "Caricamento delle segnalazioni",
  statusLabel: "Stato",
  reportedBy: "Segnalata da",
  reportedAt: "Ricevuta il",
  commentTitle: "Che cosa dice",
  openCountLabel: "Segnalazioni aperte su questo prodotto",
  adminNoteTitle: "Nota dell'amministratore",
  decidedAt: "Chiusa il",
  productLabel: "Prodotto",
  openProduct: "Apri la scheda del prodotto",
  editProduct: "Correggi il prodotto",
  closeDialogTitle: "Chiudi la segnalazione",
  closeDescription:
    "La nota resta nella traccia della segnalazione: scrivi che cosa hai verificato, così chi la rilegge fra sei mesi capisce la decisione.",
  noteLabel: "Nota della decisione",
  confirmClose: "Chiudi la segnalazione",
  deciding: "Decisione in corso",
} as const;

/** Ritiro e correzione di un prodotto. */
export const adminProduct = {
  title: "Correggi il prodotto",
  description:
    "Cambia quello che l'etichetta dice davvero. Il voto si ricalcola mentre scrivi: quello che vedi sotto è il voto che avrà il prodotto dopo il salvataggio.",
  loading: "Caricamento del prodotto",
  reasonLabel: "Perché lo stai cambiando",
  reasonPlaceholder:
    "Per esempio: i dati venivano da una pagina che descrive un altro formato.",
  save: "Salva la correzione",
  saving: "Salvataggio in corso",
  savedTitle: "Prodotto corretto",
  savedDescription:
    "La scheda è aggiornata e la valutazione ha una versione nuova. La precedente resta.",
  identityTitle: "Identità",
  brandLabel: "Marca",
  nameLabel: "Nome",
  speciesLabel: "Specie",
  formLabel: "Formato",
  lifeStageLabel: "Età",
  categoryLabel: "Categoria",
  /*
   * Il codice a barre non si cambia, e non basta non disegnarlo: chi cerca il
   * campo deve sapere perché non c'è, o lo chiederà di nuovo fra un mese.
   */
  barcodeLabel: "Codice a barre",
  barcodeFixed:
    "Il codice a barre è l'identità del prodotto e non si cambia: un codice sbagliato è un prodotto da ritirare, non da rinominare.",
  recipeTitle: "Composizione",
  recipeEmpty: "Nessun ingrediente dichiarato.",
  ingredientNameLabel: "Ingrediente",
  ingredientPercentageLabel: "Percentuale dichiarata",
  addIngredient: "Aggiungi un ingrediente",
  removeIngredient: "Togli questo ingrediente",
  constituentsTitle: "Costituenti analitici",

  /** Il voto prima e dopo, calcolato nel browser dal motore dei contratti. */
  previewTitle: "Come cambia il voto",
  previewDescription:
    "Calcolato qui, con lo stesso motore del server: cambiare un ingrediente cambia un giudizio, e si vede prima di salvare.",
  previewBefore: "Adesso",
  previewAfter: "Dopo la correzione",
  previewUnchanged: "Il voto non cambia.",
  previewMissing:
    "Il voto si potrà calcolare quando la composizione e i costituenti saranno completi.",

  /*
   * Il ritiro. La conferma dice che cosa succede davvero — il prodotto sparisce
   * dal catalogo per tutti — invece di chiedere «sei sicuro?», che non è
   * un'informazione ma un modo di scaricare la responsabilità su chi preme.
   */
  retire: "Ritira dal catalogo",
  retireDialogTitle: "Ritira il prodotto dal catalogo",
  retireConsequence:
    "Il prodotto sparisce dal catalogo, dalla ricerca, dalle classifiche e dalle alternative, per tutti. Chi ce l'ha fra i preferiti o in cronologia lo trova ritirato. Non viene cancellato e la valutazione resta, ma non si rimette in catalogo da qui.",
  retireReasonLabel: "Perché lo ritiri",
  retireReasonPlaceholder:
    "Per esempio: il prodotto non è cibo per animali, i dati vengono da una pagina sbagliata.",
  retireConfirm: "Ritira il prodotto",
  retiring: "Ritiro in corso",
  retiredTitle: "Prodotto ritirato",
  retiredDescription:
    "Il prodotto non è più in catalogo. Il motivo che hai scritto resta nella traccia.",
} as const;

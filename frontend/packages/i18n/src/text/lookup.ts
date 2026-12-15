/** The assisted search: the four outcomes of `LookupResult`, said in words. */
export const lookup = {
  title: "Ricerca assistita",
  formQueryLabel: "Prodotto da cercare",
  formQueryPlaceholder: "Marca e nome, come sulla confezione",
  formBarcodeLabel: "Codice a barre (facoltativo)",
  formSpeciesLabel: "Animale",
  speciesPlaceholder: "Scegli l'animale",
  submit: "Cerca sul web",
  submitting: "Invio in corso",
  pendingTitle: "Sto cercando sul web",
  pendingDescription:
    "Leggiamo le pagine del produttore, estraiamo la ricetta e la valutiamo. Ci vuole qualche decina di secondi: puoi restare qui.",
  pendingSpinner: "Ricerca in corso",
  resolvedTitle: "Prodotto trovato",
  resolvedDescription: "Abbiamo la ricetta e la valutazione.",
  openProduct: "Apri la scheda",
  candidatesTitle: "Quale di questi è il tuo prodotto?",
  candidatesDescription:
    "Non siamo sicuri: scegli il prodotto giusto fra questi.",
  candidatesListLabel: "Prodotti proposti",
  chooseCandidate: "È questo",
  candidateSource: "Pagina di origine",
  noneTitle: "Nessuno di questi è il mio prodotto",
  noneDescription:
    "Se nessuno corrisponde, riprendiamo la ricerca con quello che ci hai detto.",
  chooseNone: "Non è tra questi",
  notFoundTitle: "Non l'abbiamo trovato",
  notFoundDescription:
    "Non siamo riusciti a trovare questo prodotto sul web. Prova a scrivere la marca e il nome come sono stampati sulla confezione, oppure cerca a catalogo.",
  retry: "Riprova con un'altra descrizione",
  backToSearch: "Torna alla ricerca",
  goToCatalogue: "Cerca a catalogo",
  /**
   * Perché la ricerca si è rotta: una frase per ciascuno dei motivi del
   * contratto (`LookupFailureReason`), più un ripiego per il motivo che non
   * conosciamo — un motivo nuovo nel contratto non deve mai lasciare la
   * schermata senza parole.
   *
   * «Rotta» non è «non trovato»: le frasi qui dentro non dicono mai che il
   * prodotto non esiste. Due sole invitano a riprovare, `timeout` e
   * `ai_unavailable`, perché sono le due in cui riprovare può cambiare
   * l'esito; con una risposta che non possiamo leggere o una ricetta che non
   * siamo riusciti a estrarre, riprovare darebbe lo stesso esito, e chiederlo
   * sarebbe prendere in giro chi legge.
   */
  failed: {
    timeout: {
      title: "La ricerca ci sta mettendo troppo",
      description:
        "Il servizio non ha risposto in tempo. Puoi rilanciare la ricerca.",
    },
    ai_unavailable: {
      title: "La ricerca assistita non è disponibile",
      description:
        "Il servizio che legge le pagine dei produttori non risponde in questo momento. Non dipende dal prodotto: riprova fra poco.",
    },
    ai_invalid_response: {
      title: "La risposta della ricerca non è utilizzabile",
      description:
        "Abbiamo ricevuto una risposta che non possiamo leggere, quindi ci fermiamo invece di inventare una valutazione. Riprovare darebbe lo stesso esito: cerca il prodotto a catalogo.",
    },
    extraction_failed: {
      title: "Non siamo riusciti a leggere la ricetta",
      description:
        "Abbiamo trovato la pagina del prodotto ma non siamo riusciti a ricavarne gli ingredienti, e senza ricetta non c'è valutazione. Riprovare darebbe lo stesso esito: cerca il prodotto a catalogo.",
    },
    unknown: {
      title: "La ricerca non è riuscita",
      description: "Riprova fra poco.",
    },
  },
} as const;

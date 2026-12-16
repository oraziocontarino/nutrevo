/** The assisted search: the four outcomes of `LookupResult`, said in words. */
export const lookup = {
  title: "Ricerca assistita",
  formQueryLabel: "Prodotto da cercare",
  formQueryPlaceholder: "Marca e nome, come sulla confezione",
  formBarcodeLabel: "Codice a barre (facoltativo)",
  formSpeciesLabel: "Animale",
  speciesPlaceholder: "Scegli l'animale",
  submit: "Avvia la ricerca",
  submitting: "Invio in corso",
  /**
   * L'attesa, e il perché dell'attesa.
   *
   * Lo stato `pending` **è** il segnale che il catalogo non conosceva il
   * prodotto: il backend lo scrive solo quando la risposta immediata non c'è.
   * Quindi la frase dice quella cosa lì — è la prima volta che questo prodotto
   * viene chiesto — perché è l'unica risposta alla domanda che si fa chi guarda
   * una rotella girare: «perché ci mette tanto?».
   *
   * Quello che la frase **non** dice è dove stiamo guardando. «Leggiamo le
   * pagine del produttore» era una promessa: senza licenza della ricerca
   * assistita nessuna pagina viene letta, e una frase che racconta un lavoro
   * che non sta avvenendo è una bugia detta a chi aspetta.
   */
  pendingTitle: "È la prima volta che qualcuno cerca questo prodotto",
  pendingDescription:
    "Non ce l'abbiamo ancora in catalogo, quindi lo stiamo cercando da zero: ci vogliono alcune decine di secondi. Puoi restare su questa pagina, il risultato compare qui appena è pronto.",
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
  /**
   * Niente trovato: l'**esito**, non il luogo in cui abbiamo guardato.
   *
   * «Non siamo riusciti a trovarlo sul web» diceva una cosa che non sempre è
   * successa — senza licenza della ricerca assistita il web non viene letto
   * affatto — e chi legge non ha modo di accorgersene. Resta vero in ogni caso
   * quello che conta per lui: il prodotto non ce l'abbiamo, e la ricerca non ha
   * dato niente.
   *
   * Due frasi e non una, perché il passo successivo è diverso. Chi ha scritto
   * una descrizione può riscriverla meglio; a chi ha inquadrato una scatola
   * «riprova con un'altra descrizione» non dice niente — il codice l'ha già
   * letto bene — e l'unica strada utile è il catalogo.
   */
  notFoundTitle: "Non l'abbiamo trovato",
  notFoundDescription:
    "Questo prodotto non è nel nostro catalogo e la ricerca non ha dato risultati. Prova a scrivere la marca e il nome come sono stampati sulla confezione, oppure cercalo a catalogo.",
  notFoundScanDescription:
    "Il codice a barre l'abbiamo letto, ma questo prodotto non è nel nostro catalogo e la ricerca non ha dato risultati. Puoi scansionare un altro prodotto, oppure cercarlo a catalogo per marca e nome.",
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

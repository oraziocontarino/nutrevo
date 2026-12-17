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
  /*
   * Il titolo e la riga sotto non stanno più qui ma in
   * `lookupCandidatesTitle`/`lookupCandidatesDescription`, in fondo a questo
   * file: da quando solo un codice a barre è una certezza, i candidati possono
   * essere uno solo, e «Quale di questi» sopra un elenco di uno sembra un
   * difetto.
   */
  candidatesListLabel: "Prodotti proposti",
  chooseCandidate: "È questo",
  candidateSource: "Pagina di origine",
  noneTitle: "Nessuno di questi è il mio prodotto",
  noneDescription:
    "Se nessuno corrisponde, riprendiamo la ricerca con quello che ci hai detto.",
  chooseNone: "Non è tra questi",
  /**
   * Niente da mostrare: l'**esito**, non il luogo in cui abbiamo guardato, e una
   * voce per ciascun motivo del contratto (`LookupNotFoundReason`).
   *
   * `no_match` — «non siamo riusciti a trovarlo sul web» diceva una cosa che non
   * sempre è successa (senza licenza della ricerca assistita il web non viene
   * letto affatto) e chi legge non ha modo di accorgersene. Resta vero in ogni
   * caso quello che conta per lui: il prodotto non ce l'abbiamo, e la ricerca non
   * ha dato niente.
   *
   * `not_pet_food` — qualcosa l'abbiamo trovato e non ci è sembrato un alimento
   * per cani o gatti, quindi non l'abbiamo valutato. La frase dice «non ci
   * sembra», mai «non è»: chi legge può avere in mano un sacco di crocchette, e
   * dargli del bugiardo su una cosa che sta guardando è il modo peggiore di
   * sbagliare. Per questo ammette l'errore e indica la via d'uscita, che è il
   * catalogo per marca e nome.
   *
   * Due descrizioni per motivo e non una, perché il passo successivo è diverso.
   * Chi ha scritto una descrizione può riscriverla meglio; a chi ha inquadrato
   * una scatola «riprova con un'altra descrizione» non dice niente — il codice
   * l'ha già letto bene — e l'unica strada utile è il catalogo.
   */
  notFound: {
    no_match: {
      title: "Non l'abbiamo trovato",
      description:
        "Questo prodotto non è nel nostro catalogo e la ricerca non ha dato risultati. Prova a scrivere la marca e il nome come sono stampati sulla confezione, oppure cercalo a catalogo.",
      scanDescription:
        "Il codice a barre l'abbiamo letto, ma questo prodotto non è nel nostro catalogo e la ricerca non ha dato risultati. Puoi scansionare un altro prodotto, oppure cercarlo a catalogo per marca e nome.",
    },
    not_pet_food: {
      title: "Non ci sembra un alimento per cani o gatti",
      description:
        "Abbiamo trovato qualcosa, ma non ci sembra cibo per animali, quindi preferiamo non dargli un voto piuttosto che valutare il prodotto sbagliato. Può darsi che ci stiamo sbagliando: prova a cercarlo a catalogo per marca e nome.",
      scanDescription:
        "Il codice a barre l'abbiamo letto, ma quello che abbiamo trovato non ci sembra cibo per animali, quindi preferiamo non dargli un voto piuttosto che valutare il prodotto sbagliato. Può darsi che ci stiamo sbagliando: prova a cercarlo a catalogo per marca e nome.",
    },
    /**
     * `invalid_barcode` — il codice letto non torna: l'ultima cifra di un codice a
     * barre si calcola dalle altre, e qui non corrisponde, quindi la fotocamera ha
     * letto male. Non è un buco del catalogo e non è colpa di chi ha inquadrato:
     * la frase lo dice in parole semplici e dice cosa fare, che è inquadrare di
     * nuovo. Nessuna parola su «controlli» o «cifre».
     *
     * `name_needed` — il codice è un codice vero ma non ci dice niente, e cercare un
     * numero non serve a nulla. È una domanda, non un fallimento: la frase chiede
     * il nome e dice a cosa serve la risposta, senza promettere dove andremo a
     * guardare. Sotto la frase sta il campo (vedi `nameNeeded`).
     */
    invalid_barcode: {
      title: "Non siamo riusciti a leggere il codice",
      description:
        "La lettura del codice a barre non è andata a buon fine. Succede, e non hai sbagliato niente: riprova inquadrandolo di nuovo.",
      scanDescription:
        "La lettura del codice a barre non è andata a buon fine. Succede, e non hai sbagliato niente: riprova inquadrandolo di nuovo, con la confezione ferma e ben illuminata.",
    },
    name_needed: {
      title: "Questo codice non ci dice niente",
      description:
        "Il codice non è tra quelli che conosciamo. Come si chiama il prodotto? Scrivi la marca e il nome come sono stampati sulla confezione e lo cerchiamo da lì.",
      scanDescription:
        "Il codice l'abbiamo letto bene, ma non è tra quelli che conosciamo. Come si chiama il prodotto? Scrivi la marca e il nome come sono stampati sulla confezione e lo cerchiamo da lì: il codice lo teniamo noi.",
    },
  },
  /** Il campo che segue `name_needed`: una sola domanda, un solo gesto. */
  nameNeeded: {
    fieldLabel: "Marca e nome del prodotto",
    fieldPlaceholder: "Per esempio: marca, nome e gusto",
    submit: "Cerca per nome",
  },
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

/**
 * La domanda sopra i candidati, che cambia quando il candidato è uno solo.
 *
 * Serve perché è cambiata la regola, non la grafica. Da quando **solo un codice a
 * barre è una certezza**, un prodotto riconosciuto dal nome scritto o letto sul
 * fronte della confezione arriva sempre come proposta — anche quando ne esiste una
 * sola e combacia parola per parola. «Quale di questi è il tuo prodotto?» sopra un
 * elenco di uno sembra un difetto; «È questo il prodotto che cerchi?» è la stessa
 * domanda, fatta bene.
 */
export function lookupCandidatesTitle(count: number): string {
  return count === 1
    ? "\u00c8 questo il prodotto che cerchi?"
    : "Quale di questi \u00e8 il tuo prodotto?";
}

/**
 * La riga sotto la domanda.
 *
 * Al singolare dice **anche** la via d'uscita, e non è una ripetizione del bottone
 * «Non è tra questi»: con tre proposte si vede da sé che c'è da scegliere, con una
 * sola chi legge ha bisogno di sapere che dire di no non è un vicolo cieco ma
 * un'altra ricerca.
 */
export function lookupCandidatesDescription(count: number): string {
  return count === 1
    ? "L'abbiamo riconosciuto dalle parole sulla confezione, quindi potremmo sbagliarci. Se non \u00e8 lui, cerchiamo ancora."
    : "Non siamo sicuri: scegli il prodotto giusto fra questi.";
}

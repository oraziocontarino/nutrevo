/**
 * Every word the web application shows, in one place.
 *
 * Neither the design system nor the hooks of business-logic hold a sentence: they
 * speak in stable keys (`labelKey`, `bandKey`, `messageKey`, `reasonKey`), and this
 * file is where a key becomes Italian. Screens read from here and pass strings down
 * as props.
 *
 * The functions at the bottom are formatting, not logic: they assemble a sentence
 * out of numbers the contract already decided. No threshold, no grade and no level
 * is computed here.
 */
import type {
  AdditiveCategory,
  AdditiveRisk,
  AlternativeReason,
  CriterionLabelKey,
  CriterionLevel,
  FlagSeverity,
  Grade,
  HistorySource,
  IngredientCategory,
  IngredientFlagCode,
  LifeStage,
  MeasureUnit,
  ProblemCode,
  ProductCategory,
  ProductForm,
  ScoreBand,
  ScoreCriterion,
  Species,
} from "@nutrevo/contracts";
import type { ApiErrorMessageKey } from "@nutrevo/api-client";
import type { ScanErrorReason } from "@nutrevo/business-logic";

/* ------------------------------------------------------------------ numbers */

const decimal = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat("it-IT", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatNumber(value: number): string {
  return decimal.format(value);
}

export function formatInteger(value: number): string {
  return integer.format(value);
}

/** An ISO 8601 instant as the reader sees it. The invalid date is never printed. */
export function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? iso : dateTime.format(parsed);
}

/* -------------------------------------------------------------- the lexicon */

const criterionNames: Readonly<Record<ScoreCriterion, string>> = {
  ingredientQuality: "Qualità degli ingredienti",
  proteinSource: "Fonte proteica",
  transparency: "Trasparenza dell'etichetta",
  nutritionalAdequacy: "Adeguatezza nutrizionale",
  carbohydrateLoad: "Carico di carboidrati",
  additives: "Additivi",
  energyDensity: "Densità energetica",
};

const criterionLabels: Readonly<Record<CriterionLabelKey, string>> = {
  "ingredientQuality.good": "Ingredienti di buona qualità",
  "ingredientQuality.mixed": "Qualità degli ingredienti mista",
  "ingredientQuality.poor": "Ingredienti di scarsa qualità",
  "ingredientQuality.unknown": "Qualità non valutabile",
  "proteinSource.named": "Fonte animale dichiarata",
  "proteinSource.mixed": "Fonte animale in parte generica",
  "proteinSource.generic": "Fonte animale generica",
  "proteinSource.unknown": "Fonte proteica non valutabile",
  "transparency.detailed": "Etichetta dettagliata",
  "transparency.partial": "Etichetta parziale",
  "transparency.opaque": "Etichetta poco trasparente",
  "transparency.unknown": "Trasparenza non valutabile",
  "nutritionalAdequacy.complete": "Completo per questa fase di vita",
  "nutritionalAdequacy.acceptable": "Accettabile per questa fase di vita",
  "nutritionalAdequacy.insufficient": "Insufficiente per questa fase di vita",
  "nutritionalAdequacy.unknown": "Adeguatezza non valutabile",
  "carbohydrateLoad.low": "Carboidrati contenuti",
  "carbohydrateLoad.moderate": "Carboidrati moderati",
  "carbohydrateLoad.high": "Carboidrati elevati",
  "carbohydrateLoad.unknown": "Carboidrati non valutabili",
  "additives.none": "Nessun additivo artificiale",
  "additives.few": "Pochi additivi",
  "additives.many": "Molti additivi",
  "additives.unknown": "Additivi non valutabili",
  "energyDensity.balanced": "Energia equilibrata",
  "energyDensity.rich": "Energia abbondante",
  "energyDensity.tooCaloric": "Troppo calorico",
  "energyDensity.unknown": "Energia non valutabile",
};

const levels: Readonly<Record<CriterionLevel, string>> = {
  good: "buono",
  moderate: "nella media",
  bad: "scarso",
};

const bands: Readonly<Record<ScoreBand, string>> = {
  excellent: "Ottimo",
  good: "Buono",
  mediocre: "Mediocre",
  poor: "Scarso",
  bad: "Pessimo",
};

/** The unit written out in full, for the column of the method page. */
const unitNames: Readonly<Record<MeasureUnit, string>> = {
  percent: "percentuale",
  gram: "grammi",
  kcal: "kcal per 100 g",
  count: "conteggio",
  ratio: "rapporto",
  none: "nessuna",
};

const units: Readonly<Record<MeasureUnit, string>> = {
  percent: "%",
  gram: "g",
  kcal: "kcal",
  count: "",
  ratio: "",
  none: "",
};

const species: Readonly<Record<Species, string>> = {
  dog: "Cane",
  cat: "Gatto",
};

const productForms: Readonly<Record<ProductForm, string>> = {
  dry: "Secco",
  wet: "Umido",
  raw: "Crudo",
  treat: "Snack",
  supplement: "Integratore",
};

const lifeStages: Readonly<Record<LifeStage, string>> = {
  puppy_kitten: "Cucciolo",
  adult: "Adulto",
  senior: "Anziano",
  all: "Tutte le età",
};

const categories: Readonly<Record<ProductCategory, string>> = {
  dry_complete: "Secco completo",
  wet_complete: "Umido completo",
  raw: "Crudo",
  treats: "Snack",
  supplements: "Integratori",
  complementary: "Complementare",
};

const additiveCategories: Readonly<Record<AdditiveCategory, string>> = {
  flavour: "Aromatizzante",
  colour: "Colorante",
  preservative: "Conservante",
  antioxidant: "Antiossidante",
  emulsifier: "Emulsionante",
  sweetener: "Dolcificante",
  thickener: "Addensante",
  other: "Altro",
};

const additiveRisks: Readonly<Record<AdditiveRisk, string>> = {
  none: "Nessun rischio noto",
  limited: "Rischio limitato",
  moderate: "Rischio moderato",
  high: "Rischio elevato",
};

const ingredientCategories: Readonly<Record<IngredientCategory, string>> = {
  named_meat: "Carne dichiarata",
  meat_meal: "Farina di carne",
  animal_by_product: "Sottoprodotto animale",
  grain: "Cereali",
  refined_grain: "Cereali raffinati",
  legume: "Legumi",
  vegetable: "Verdura",
  fruit: "Frutta",
  fat_oil: "Grassi e oli",
  fibre: "Fibre",
  additive_artificial: "Additivi artificiali",
  additive_natural: "Additivi naturali",
  vitamin_mineral: "Vitamine e minerali",
  preservative_artificial: "Conservanti artificiali",
  sweetener: "Dolcificanti",
  unknown: "Non riconosciuto",
};

const ingredientFlags: Readonly<Record<IngredientFlagCode, string>> = {
  unnamed_animal_by_product: "Sottoprodotto animale non dichiarato",
  unnamed_animal_source: "Fonte animale non dichiarata",
  refined_grain: "Cereale raffinato",
  unrecognised_ingredient: "Ingrediente non riconosciuto",
};

/** How loud a flag is, turned into the three marks `IngredientList` draws. */
const flagMarks: Readonly<
  Record<FlagSeverity, "positive" | "neutral" | "warning">
> = {
  info: "neutral",
  caution: "warning",
  warning: "warning",
};

const alternativeReasons: Readonly<Record<AlternativeReason, string>> = {
  higher_score: "Punteggio migliore",
  fewer_additives: "Meno additivi",
  lower_energy: "Meno calorico",
  better_protein: "Fonte proteica migliore",
  same_brand: "Stessa marca",
};

const historySources: Readonly<Record<HistorySource, string>> = {
  scan: "Scansione",
  search: "Ricerca",
  link: "Collegamento",
};

const scanErrors: Readonly<Record<ScanErrorReason, string>> = {
  unreadable: "Non si legge nessun codice: riprova inquadrando meglio.",
  camera_failed:
    "La fotocamera non è disponibile: puoi caricare una foto del codice.",
  unsupported:
    "Questo browser non sa leggere i codici a barre dal vivo: carica una foto del codice.",
};

/** The sentence of every error the middleware decided to show. */
const apiErrors: Readonly<Record<ApiErrorMessageKey, string>> = {
  "apiError.offline": "Sei senza rete: riprova quando torna il collegamento.",
  "apiError.generic": "Qualcosa è andato storto. Riprova fra poco.",
  "apiError.sessionEnded": "La sessione è scaduta: accedi di nuovo.",
  "apiError.code.validation_failed": "Alcuni dati inviati non vanno bene.",
  "apiError.code.unauthorized": "Serve l'accesso per questa operazione.",
  "apiError.code.forbidden": "Non hai i permessi per questa operazione.",
  "apiError.code.invalid_credentials": "Email o password non corrispondono.",
  "apiError.code.session_expired": "La sessione è scaduta: accedi di nuovo.",
  "apiError.code.not_found": "Non abbiamo trovato quello che cercavi.",
  "apiError.code.product_not_found": "Questo prodotto non è a catalogo.",
  "apiError.code.evaluation_not_found":
    "Questo prodotto non ha ancora una valutazione.",
  "apiError.code.lookup_not_found": "Questa ricerca non esiste più.",
  "apiError.code.lookup_expired": "La ricerca è scaduta: rilanciala.",
  "apiError.code.review_edit_not_found": "Questa proposta non esiste più.",
  "apiError.code.review_edit_not_pending":
    "Questa proposta è già stata decisa.",
  "apiError.code.ranking_not_found": "Questa classifica non esiste.",
  "apiError.code.favorite_already_exists": "È già fra i preferiti.",
  "apiError.code.history_entry_not_found":
    "Questa voce di cronologia non esiste più.",
  "apiError.code.conflict": "Qualcun altro ha cambiato questi dati nel mentre.",
  "apiError.code.duplicate_product": "Questo prodotto è già a catalogo.",
  "apiError.code.rate_limited": "Troppe richieste: aspetta qualche istante.",
  "apiError.code.payload_too_large": "I dati inviati sono troppo grandi.",
  "apiError.code.ai_unavailable":
    "La ricerca assistita non è disponibile in questo momento.",
  "apiError.code.ai_invalid_response":
    "La ricerca assistita ha risposto in modo inatteso: riprova.",
  "apiError.code.backend_unavailable":
    "Il servizio non risponde: riprova fra poco.",
  "apiError.code.internal_error": "Errore del servizio. Riprova fra poco.",
};

/** The card of an additive, by the `descriptionKey` the contract carries. */
const additiveDescriptions: Readonly<Record<string, string>> = {
  "additive.e320":
    "Antiossidante di sintesi usato per conservare i grassi. In alcuni paesi è limitato nel cibo per l'uomo.",
  "additive.e321":
    "Antiossidante di sintesi, spesso usato insieme al BHA per lo stesso scopo.",
  "additive.e171":
    "Colorante bianco. Non aggiunge nulla al valore nutritivo dell'alimento.",
  "additive.artificial_flavour":
    "Aroma di sintesi, aggiunto per rendere l'alimento più appetibile.",
  "additive.added_sweetener":
    "Dolcificante aggiunto: rende l'alimento più appetibile, non più nutriente.",
};

/* ------------------------------------------------------------ the sentences */

export const it = {
  app: {
    name: "Nutrevo",
    skipToContent: "Vai al contenuto",
    mainLandmark: "Contenuto principale",
    navigation: "Navigazione principale",
    loading: "Caricamento in corso",
    retry: "Riprova",
    close: "Chiudi",
    cancel: "Annulla",
    dismissAlert: "Chiudi l'avviso",
    themeToggle: "Tema scuro",
    genericErrorTitle: "Errore",
  },

  nav: {
    history: "Cronologia",
    alternatives: "Alternative",
    scan: "Scansiona",
    rankings: "Classifiche",
    search: "Cerca",
    favorites: "Preferiti",
    preferences: "Preferenze alimentari",
    method: "Metodo di valutazione",
    admin: "Amministrazione",
    login: "Accedi",
    logout: "Esci",
  },

  search: {
    title: "Cerca un prodotto",
    fieldLabel: "Cerca un prodotto",
    placeholder: "Marca, nome o codice a barre",
    clear: "Cancella la ricerca",
    description: "Scrivi almeno due caratteri.",
    resultsLabel: "Risultati della ricerca",
    searching: "Sto cercando",
    emptyTitle: "Nessun prodotto a catalogo",
    emptyDescription:
      "Non abbiamo questo prodotto. Possiamo cercarlo sul web e valutarlo per te.",
    startAiLookup: "Cerca sul web con l'AI",
    idleTitle: "Che cosa dai da mangiare?",
    idleDescription:
      "Cerca per marca o per nome. Se il prodotto non è a catalogo, lo cerchiamo sul web.",
  },

  lookup: {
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
  },

  scan: {
    title: "Scansiona un codice a barre",
    description:
      "Inquadra il codice a barre sulla confezione. Se la fotocamera non è disponibile, puoi caricarne una foto.",
    start: "Accendi la fotocamera",
    videoLabel: "Inquadratura della fotocamera",
    uploadLabel: "Carica una foto del codice a barre",
    reset: "Scansiona un altro prodotto",
    detectedTitle: "Codice letto",
    detectedDescription: "Stiamo cercando il prodotto che porta questo codice.",
    permissionDeniedTitle: "Fotocamera non autorizzata",
    permissionDeniedDescription:
      "Hai negato l'accesso alla fotocamera. Autorizzala nelle impostazioni del browser, oppure carica una foto del codice a barre.",
    errorTitle: "Scansione non riuscita",
  },

  product: {
    backToSearch: "Torna alla ricerca",
    scoreSectionLabel: "Valutazione",
    positiveTitle: "Positivo",
    negativeTitle: "Negativo",
    criteriaEmpty: "Nessun criterio da mostrare.",
    additivesTitle: "Additivi",
    additivesEmpty: "Nessun additivo rilevato nella ricetta.",
    additiveOpen: "Apri la scheda dell'additivo",
    additiveCodeLabel: "Codice",
    additiveCategoryLabel: "Categoria",
    additiveRiskLabel: "Rischio",
    additiveSourcesTitle: "Fonti",
    ingredientsTitle: "Ingredienti",
    ingredientsEmpty: "La ricetta non è disponibile.",
    flagsTitle: "Segnalazioni",
    rationaleTitle: "Perché questo voto",
    rationaleByAi: "Motivazione scritta dall'AI",
    rationaleByHuman: "Motivazione rivista da una persona",
    constituentsTitle: "Componenti analitici",
    addFavorite: "Aggiungi ai preferiti",
    removeFavorite: "Togli dai preferiti",
    favoriteBusy: "Aggiornamento dei preferiti",
    /**
     * Da sloggati la scheda resta leggibile e condivisibile: al posto di una
     * stella che non farebbe nulla c'è l'invito ad accedere, che dice anche a
     * cosa serve.
     */
    favoriteSignedOut: "Accedi per salvarlo nei preferiti",
    seeAlternatives: "Vedi le alternative",
    seeMethod: "Metodo di valutazione",
    reportProblem: "Un problema con questo prodotto?",
    notFoundTitle: "Prodotto non trovato",
    notFoundDescription: "Questa scheda non esiste o è stata rimossa.",
    noEvaluationTitle: "Valutazione non disponibile",
    noEvaluationDescription:
      "Questo prodotto è a catalogo ma non ha ancora una valutazione.",
    loading: "Caricamento della scheda",
    scoringVersion: "Versione del motore di valutazione",
    sourcesTitle: "Fonti",
    constituents: {
      protein: "Proteine grezze",
      fat: "Grassi grezzi",
      fibre: "Fibre grezze",
      ash: "Ceneri grezze",
      moisture: "Umidità",
      carbohydrateEstimate: "Carboidrati (stima)",
      energyKcalPer100g: "Energia per 100 g",
      undeclared: "Non dichiarato",
    },
  },

  reviewEdit: {
    dialogTitle: "Segnala un problema",
    description:
      "Dicci che cosa non torna in questa valutazione. La proposta nasce «da confermare» e un amministratore la esamina.",
    rationaleLabel: "Che cosa non torna",
    rationalePlaceholder:
      "Per esempio: l'etichetta dichiara farina di pollo, non pollo fresco.",
    changeTypeLabel: "Che cosa vuoi correggere",
    changeRationale: "La motivazione del voto",
    changeCriterion: "Il punteggio di un criterio",
    newRationaleLabel: "La motivazione come dovrebbe essere",
    criterionLabel: "Criterio",
    criterionPlaceholder: "Scegli il criterio",
    scoreLabel: "Punteggio proposto, da 0 a 100",
    submit: "Invia la proposta",
    submitting: "Invio in corso",
    sentTitle: "Proposta inviata",
    sentDescription:
      "Grazie: la proposta è «da confermare» e un amministratore la esaminerà.",
  },

  method: {
    title: "Metodo di valutazione",
    intro:
      "Il voto non è un'opinione: è il risultato di un calcolo deterministico sulle stesse regole che vedi qui sotto. Questa pagina le legge dal codice che calcola il punteggio, quindi non può raccontare qualcosa di diverso da ciò che succede davvero.",
    versionLabel: "Versione del motore",
    weightsTitle: "Quanto pesa ogni criterio",
    weightsDescription:
      "I sette pesi sommano esattamente a 1. Il punteggio complessivo è la loro media pesata, da 0 a 100.",
    criterionColumn: "Criterio",
    weightColumn: "Peso",
    directionColumn: "Sezione",
    unitColumn: "Unità di misura",
    gradesTitle: "Dal punteggio al voto",
    gradesDescription:
      "Le lettere e le parole sono le stesse fasce: la lettera non aggiunge nulla al punteggio, lo riassume.",
    gradeColumn: "Voto",
    bandColumn: "In parole",
    rangeColumn: "Punteggio",
    carbohydrateTitle: "Soglie dei carboidrati, per tipo di alimento",
    carbohydrateDescription:
      "Sotto la soglia «buono» il carico è contenuto, sopra «scarso» pesa sul voto. Per i gatti, carnivori stretti, le stesse soglie si stringono.",
    carnivoreFactor: "Fattore applicato ai gatti",
    energyTitle: "Soglie dell'energia, per tipo di alimento",
    energyDescription: "Kcal in 100 g di alimento così come venduto.",
    proteinTitle: "Proteine attese sull'etichetta",
    proteinDescription:
      "Proteina grezza che ci si aspetta di leggere, per animale e per tipo di alimento.",
    minimumsTitle: "Minimi nutrizionali, sulla sostanza secca",
    minimumsDescription:
      "Proteine e grassi minimi per animale e fase di vita. «Tutte le età» è tenuta al più esigente.",
    formColumn: "Tipo",
    goodColumn: "Buono fino a",
    poorColumn: "Scarso oltre",
    axisColumn: "Fine della scala",
    proteinColumn: "Proteine",
    fatColumn: "Grassi",
    lifeStageColumn: "Fase di vita",
    speciesColumn: "Animale",
    ashTitle: "Ceneri",
    ashDescription:
      "Oltre questa quota sulla sostanza secca, le ceneri valgono una nota.",
  },

  alternatives: {
    title: "Alternative",
    forProduct: "Alternative a",
    description:
      "Prodotti della stessa categoria e per lo stesso animale, con un voto migliore.",
    listLabel: "Prodotti alternativi",
    emptyTitle: "Nessuna alternativa",
    emptyDescription:
      "Non abbiamo trovato di meglio nella stessa categoria. Non è poco.",
    pickTitle: "Scegli un prodotto",
    pickDescription:
      "Le alternative partono da un prodotto: aprine uno dalla ricerca o dalla cronologia.",
    goToSearch: "Vai alla ricerca",
    loading: "Caricamento delle alternative",
  },

  rankings: {
    title: "Classifiche",
    description: "Le categorie con almeno un prodotto valutato.",
    listLabel: "Categorie",
    productCount: "prodotti valutati",
    emptyTitle: "Nessuna classifica",
    emptyDescription: "Non c'è ancora abbastanza materiale per una classifica.",
    loading: "Caricamento delle classifiche",
    backToCategories: "Tutte le classifiche",
    entriesLabel: "Classifica",
    rankingEmptyTitle: "Classifica vuota",
    rankingEmptyDescription:
      "Questa categoria non ha ancora prodotti valutati.",
  },

  history: {
    title: "Cronologia",
    description: "I prodotti che hai guardato, dal più recente.",
    listLabel: "Prodotti guardati",
    remove: "Togli dalla cronologia",
    emptyTitle: "Cronologia vuota",
    emptyDescription: "Qui finiscono i prodotti che apri.",
    loading: "Caricamento della cronologia",
  },

  favorites: {
    title: "Preferiti",
    description: "I prodotti che hai messo da parte.",
    listLabel: "Prodotti preferiti",
    emptyTitle: "Nessun preferito",
    emptyDescription: "Apri un prodotto e mettilo fra i preferiti.",
    loading: "Caricamento dei preferiti",
  },

  preferences: {
    title: "Preferenze alimentari",
    description:
      "Le preferenze filtrano e ordinano quello che ti mostriamo. Non cambiano il voto di un prodotto.",
    speciesLabel: "Animale",
    speciesPlaceholder: "Nessuna preferenza",
    lifeStageLabel: "Fase di vita",
    lifeStagePlaceholder: "Nessuna preferenza",
    avoidTitle: "Ingredienti da evitare",
    avoidLabel: "Famiglie di ingredienti da evitare",
    riskLabel: "Segnala gli additivi più rischiosi di",
    riskPlaceholder: "Non segnalare nessun additivo",
    save: "Salva le preferenze",
    saving: "Salvataggio in corso",
    savedTitle: "Preferenze salvate",
    loading: "Caricamento delle preferenze",
  },

  login: {
    title: "Accedi",
    description:
      "Serve l'accesso per i preferiti, la cronologia e le preferenze.",
    emailLabel: "Email",
    passwordLabel: "Password",
    submit: "Accedi",
    submitting: "Accesso in corso",
    invalidCredentials: "Email o password non corrispondono.",
    alreadySignedIn: "Hai già effettuato l'accesso.",
    requiredTitle: "Serve l'accesso",
    requiredDescription: "Accedi per vedere questa pagina.",
    goToLogin: "Vai all'accesso",
  },

  admin: {
    title: "Pannello di amministrazione",
    description:
      "Le proposte di modifica «da confermare». Confronta la valutazione attuale con quella proposta, poi decidi.",
    queueLabel: "Proposte da confermare",
    emptyTitle: "Nessuna proposta",
    emptyDescription: "La coda è vuota.",
    loading: "Caricamento della coda",
    proposedBy: "Proposta da",
    proposedAt: "Inviata il",
    productLabel: "Prodotto",
    openProduct: "Apri la scheda del prodotto",
    rationaleTitle: "Motivo della proposta",
    changesTitle: "Che cosa cambierebbe",
    currentTitle: "Valutazione attuale",
    proposedTitle: "Come sarebbe",
    changeRationale: "Motivazione del voto",
    changeCriterion: "Punteggio di un criterio",
    changeFlag: "Segnalazione su un ingrediente",
    changeRecipe: "Composizione della ricetta",
    flagAdd: "Da aggiungere",
    flagRemove: "Da togliere",
    recipeIngredients: "ingredienti proposti",
    approve: "Approva",
    reject: "Rifiuta",
    deciding: "Decisione in corso",
    rejectDialogTitle: "Rifiuta la proposta",
    rejectDescription:
      "Il motivo è mostrato a chi ha proposto la modifica: scrivine uno che si capisca.",
    rejectReasonLabel: "Motivo del rifiuto",
    rejectConfirm: "Rifiuta la proposta",
    forbiddenTitle: "Pagina riservata",
    forbiddenDescription:
      "Il pannello di amministrazione è riservato agli amministratori.",
  },
} as const;

/* ------------------------------------------------------------- the lookups */

export const translate = {
  criterion: (criterion: ScoreCriterion): string => criterionNames[criterion],
  criterionLabel: (key: CriterionLabelKey): string => criterionLabels[key],
  level: (level: CriterionLevel): string => levels[level],
  unit: (unit: MeasureUnit): string => unitNames[unit],
  band: (band: ScoreBand): string => bands[band],
  species: (value: Species): string => species[value],
  productForm: (value: ProductForm): string => productForms[value],
  lifeStage: (value: LifeStage): string => lifeStages[value],
  category: (value: ProductCategory): string => categories[value],
  additiveCategory: (value: AdditiveCategory): string =>
    additiveCategories[value],
  additiveRisk: (value: AdditiveRisk): string => additiveRisks[value],
  ingredientCategory: (value: IngredientCategory): string =>
    ingredientCategories[value],
  ingredientFlag: (value: IngredientFlagCode): string => ingredientFlags[value],
  flagMark: (value: FlagSeverity): "positive" | "neutral" | "warning" =>
    flagMarks[value],
  alternativeReason: (value: AlternativeReason): string =>
    alternativeReasons[value],
  historySource: (value: HistorySource): string => historySources[value],
  scanError: (value: ScanErrorReason): string => scanErrors[value],
  apiError: (key: ApiErrorMessageKey): string => apiErrors[key],
  problemCode: (code: ProblemCode): string =>
    apiErrors[`apiError.code.${code}`],
  /** The card of an additive; an additive we have no text for still shows its risk. */
  additiveDescription: (key: string, risk: AdditiveRisk): string =>
    additiveDescriptions[key] ?? additiveRisks[risk],
};

/* ---------------------------------------------------------- the formatting */

/** «32%», «419 kcal», «3». Never a threshold, only the number and its unit. */
export function formatMeasurement(value: number, unit: MeasureUnit): string {
  const suffix = units[unit];
  if (suffix === "") {
    return formatNumber(value);
  }
  return suffix === "%"
    ? `${formatNumber(value)}%`
    : `${formatNumber(value)} ${suffix}`;
}

/** The whole sentence a `ScoreGauge` is read out as. */
export function scoreAccessibleLabel(
  score: number,
  grade: Grade,
  band: ScoreBand,
): string {
  return `Punteggio ${formatInteger(score)} su 100, voto ${grade}, ${bands[band].toLowerCase()}`;
}

/** The sentence a `ScaleBar` is read out as: value, unit and verdict, never a colour. */
export function scaleAccessibleLabel(
  criterion: ScoreCriterion,
  valueLabel: string,
  level: CriterionLevel,
): string {
  return `${criterionNames[criterion]}: ${valueLabel}, ${levels[level]}`;
}

/** «Buona Crocchetta — Adult Chicken & Rice» */
export function productTitle(brand: string, name: string): string {
  return `${brand} — ${name}`;
}

/** «1ª in Secco completo» and friends: the position said in words. */
export function rankPosition(position: number): string {
  return `${formatInteger(position)}ª posizione`;
}

/** «128 prodotti valutati» */
export function productCount(count: number): string {
  return `${formatInteger(count)} ${it.rankings.productCount}`;
}

/** The weight of a criterion, as the method page prints it. */
export function formatWeight(weight: number): string {
  return `${decimal.format(weight * 100)}%`;
}

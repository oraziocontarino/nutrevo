/**
 * «Metodo di valutazione»: the page that explains the score. Only headings and
 * captions live here — the weights, the thresholds and the bands are read at
 * run time from `contracts/src/domain/scoring.ts`, so the page cannot lie.
 */
export const method = {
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
} as const;

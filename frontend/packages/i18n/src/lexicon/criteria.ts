/**
 * The words of an evaluation: the seven criteria, their verdicts, the bands and
 * the units. Every record is keyed by an enum of `@nutrevo/contracts`, so the
 * compiler — and `coverage.test.ts` — notice a value that nobody translated.
 */
import type {
  CriterionLabelKey,
  CriterionLevel,
  MeasureUnit,
  ScoreBand,
  ScoreCriterion,
} from "@nutrevo/contracts";

export const criterionNames: Readonly<Record<ScoreCriterion, string>> = {
  ingredientQuality: "Qualità degli ingredienti",
  proteinSource: "Fonte proteica",
  transparency: "Trasparenza dell'etichetta",
  nutritionalAdequacy: "Adeguatezza nutrizionale",
  carbohydrateLoad: "Carico di carboidrati",
  additives: "Additivi",
  energyDensity: "Densità energetica",
};

export const criterionLabels: Readonly<Record<CriterionLabelKey, string>> = {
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

export const levels: Readonly<Record<CriterionLevel, string>> = {
  good: "buono",
  moderate: "nella media",
  bad: "scarso",
};

export const bands: Readonly<Record<ScoreBand, string>> = {
  excellent: "Ottimo",
  good: "Buono",
  mediocre: "Mediocre",
  poor: "Scarso",
  bad: "Pessimo",
};

/** The unit written out in full, for the column of the method page. */
export const unitNames: Readonly<Record<MeasureUnit, string>> = {
  percent: "percentuale",
  gram: "grammi",
  kcal: "kcal per 100 g",
  count: "conteggio",
  ratio: "rapporto",
  none: "nessuna",
};

/** The unit as a suffix, for a measurement printed next to its number. */
export const unitSuffixes: Readonly<Record<MeasureUnit, string>> = {
  percent: "%",
  gram: "g",
  kcal: "kcal",
  count: "",
  ratio: "",
  none: "",
};

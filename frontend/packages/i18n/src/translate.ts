/**
 * From a key of the contract to the Italian word for it.
 *
 * One function per enum, never a lookup by string: the argument is the type the
 * contract declares, so a value nobody translated does not compile. `scanError`
 * is deliberately absent — the two platforms word a failed scan differently, and
 * each app adds its own entry.
 */
import type {
  AdditiveCategory,
  AdditiveRisk,
  AlternativeReason,
  CriterionLabelKey,
  CriterionLevel,
  FlagSeverity,
  HistorySource,
  IngredientCategory,
  IngredientFlagCode,
  LifeStage,
  MeasureUnit,
  ProblemCode,
  ProductCategory,
  ProductChangeAction,
  ProductForm,
  ProductReportStatus,
  ProductReportTransition,
  ProductTarget,
  ScoreBand,
  ScoreCriterion,
  Species,
  ValidationMessageKey,
  ValidationMessageParams,
} from "@nutrevo/contracts";
import {
  bands,
  criterionLabels,
  criterionNames,
  levels,
  unitNames,
} from "./lexicon/criteria.js";
import {
  categories,
  flagMarks,
  ingredientCategories,
  ingredientFlags,
  lifeStages,
  productForms,
  productTargets,
  species,
} from "./lexicon/product.js";
import {
  additiveCategories,
  additiveDescriptions,
  additiveRisks,
} from "./lexicon/additives.js";
import { alternativeReasons, historySources } from "./lexicon/discovery.js";
import {
  productChangeActions,
  productReportStatuses,
  productReportTransitions,
} from "./lexicon/productReports.js";
import { apiErrors, type ApiErrorMessageKey } from "./lexicon/apiErrors.js";
import { validationMessages } from "./lexicon/validation.js";

export const translate = {
  criterion: (criterion: ScoreCriterion): string => criterionNames[criterion],
  criterionLabel: (key: CriterionLabelKey): string => criterionLabels[key],
  level: (level: CriterionLevel): string => levels[level],
  unit: (unit: MeasureUnit): string => unitNames[unit],
  band: (band: ScoreBand): string => bands[band],
  species: (value: Species): string => species[value],
  productForm: (value: ProductForm): string => productForms[value],
  lifeStage: (value: LifeStage): string => lifeStages[value],
  /** «Sterilizzato», «Boli di pelo»: le esigenze su cui filtra il catalogo. */
  productTarget: (value: ProductTarget): string => productTargets[value],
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
  /** Dove sta una segnalazione: «Da leggere», «In lavorazione», «Risolta»… */
  productReportStatus: (value: ProductReportStatus): string =>
    productReportStatuses[value],
  /** Che cosa fa l'amministratore, non dove finisce: è l'etichetta di un bottone. */
  productReportTransition: (value: ProductReportTransition): string =>
    productReportTransitions[value],
  productChangeAction: (value: ProductChangeAction): string =>
    productChangeActions[value],
  apiError: (key: ApiErrorMessageKey): string => apiErrors[key],
  /**
   * La frase sotto un campo sbagliato, dalla chiave che il contratto ha scelto.
   *
   * La stessa per il rifiuto del browser e per il `422` del server: le due strade
   * arrivano alla stessa chiave e quindi alla stessa frase.
   */
  validation: (
    key: ValidationMessageKey,
    params: ValidationMessageParams = {},
  ): string => validationMessages[key](params),
  problemCode: (code: ProblemCode): string =>
    apiErrors[`apiError.code.${code}`],
  /** The card of an additive; an additive we have no text for still shows its risk. */
  additiveDescription: (key: string, risk: AdditiveRisk): string =>
    additiveDescriptions[key] ?? additiveRisks[risk],
};

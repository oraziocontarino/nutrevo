/**
 * Public surface of `@nutrevo/i18n`: the Italian of both applications.
 *
 * A leaf of the graph. It depends on `@nutrevo/contracts` for the keys — that is
 * what keeps a word tied to the value it names — and on nothing else: not
 * api-client, not business-logic, not design-system. The lint says so.
 */
export const I18N_VERSION = "0.0.0";

export { it } from "./it.js";
export {
  changePassword,
  forgotPassword,
  oauth,
  register,
  resetPassword,
} from "./text/auth.js";
export { filters, showResultsLabel } from "./text/filters.js";
export {
  adminProduct,
  adminReports,
  productReport,
} from "./text/productReport.js";
export { adminProductCreate } from "./text/adminProductCreate.js";
export {
  scanInsecureContext,
  scanReadingFailed,
  scanSearchForReading,
  scanSearching,
  scanSearchingProgress,
  scanUnreadable,
  scanViewfinder,
} from "./text/scan.js";
export {
  scanDiagnostics,
  scanDiagnosticLabels,
  scanDiagnosticWords,
} from "./text/scanDiagnostics.js";
export {
  formatScanTimings,
  type ScanTimingsView,
} from "./scanTimings.js";
export {
  lookupCandidatesDescription,
  lookupCandidatesTitle,
} from "./text/lookup.js";
export { translate } from "./translate.js";
export {
  formatDateTime,
  formatInteger,
  formatNumber,
  formatUsd,
  formatWeight,
  usageMonthLabel,
} from "./numbers.js";
export {
  formatMeasurement,
  petAgeLabel,
  petBirthLabel,
  productCount,
  productTitle,
  rankPosition,
  scaleAccessibleLabel,
  scoreAccessibleLabel,
} from "./format.js";
export {
  ADDITIVE_RISK_ITEMS,
  CRITERION_ITEMS,
  INGREDIENT_CATEGORY_ITEMS,
  LIFE_STAGE_ITEMS,
  PRODUCT_CATEGORY_ITEMS,
  PRODUCT_FORM_ITEMS,
  PET_COAT_COLOR_ITEMS,
  PET_ICON_ITEMS,
  PRODUCT_TARGET_ITEMS,
  SPECIES_ITEMS,
  BIRTH_MODE_ITEMS,
  type OptionItem,
} from "./options.js";
export { apiErrors, type ApiErrorMessageKey } from "./lexicon/apiErrors.js";
export {
  bands,
  criterionLabels,
  criterionNames,
  levels,
  unitNames,
  unitSuffixes,
} from "./lexicon/criteria.js";
export {
  categories,
  flagMarks,
  ingredientCategories,
  ingredientFlags,
  lifeStages,
  productForms,
  productTargets,
  species,
} from "./lexicon/product.js";
export { petCoatColors, petIcons } from "./lexicon/pets.js";
export {
  additiveCategories,
  additiveDescriptions,
  additiveRisks,
} from "./lexicon/additives.js";
export { alternativeReasons, historySources } from "./lexicon/discovery.js";
export {
  productChangeActions,
  productReportStatuses,
  productReportTransitions,
} from "./lexicon/productReports.js";

/**
 * Public surface of `@nutrevo/business-logic`: the hooks shared by web and mobile.
 *
 * Re-exports only, never logic. `useLookupPolling` is deliberately missing — it is the
 * inside of the lookup, not something a screen mounts.
 */
export const BUSINESS_LOGIC_VERSION = "0.0.0";

export type { QueryError } from "./queryError.js";

/* lookup */
export {
  lookupPollDelayMs,
  lookupStateOf,
  LOOKUP_POLL_DELAYS_MS,
  MAX_LOOKUP_POLL_ATTEMPTS,
  type LookupFailureReason,
  type LookupState,
} from "./lookup/lookupState.js";
export {
  isRetryableLookupFailureReason,
  lookupFailureView,
  RETRYABLE_LOOKUP_FAILURE_REASONS,
  type LookupFailureKey,
  type LookupFailureView,
} from "./lookup/lookupFailure.js";
export {
  useProductLookup,
  type ProductLookup,
} from "./lookup/useProductLookup.js";
export {
  useLookupCandidateSelection,
  type LookupCandidateSelection,
} from "./lookup/useLookupCandidateSelection.js";
export {
  useOnLookupResolved,
  type OnLookupResolved,
} from "./lookup/useOnLookupResolved.js";

/* products */
export {
  analyticalConstituentRows,
  ANALYTICAL_CONSTITUENT_ORDER,
  ANALYTICAL_CONSTITUENT_UNITS,
  type AnalyticalConstituentKey,
  type AnalyticalConstituentRow,
} from "./products/analyticalConstituents.js";
export {
  ingredientRows,
  type IngredientRow,
} from "./products/ingredientRows.js";
export { useProduct, type ProductView } from "./products/useProduct.js";
export {
  useProductSearch,
  DEFAULT_SEARCH_DEBOUNCE_MS,
  type ProductSearch,
  type ProductSearchOptions,
} from "./products/useProductSearch.js";

/* evaluations */
export {
  criterionScaleOf,
  type CriterionScaleView,
} from "./evaluations/criterionScale.js";
export {
  useProductEvaluation,
  type ProductEvaluation,
} from "./evaluations/useProductEvaluation.js";
export {
  explainScore,
  useScoreExplanation,
  TOP_DRIVER_COUNT,
  type ExplanationRow,
  type ScoreExplanation,
} from "./evaluations/useScoreExplanation.js";

/* discovery */
export {
  useProductAlternatives,
  type ProductAlternatives,
  type ProductAlternativesOptions,
} from "./discovery/useProductAlternatives.js";
export { useRankings, type Rankings } from "./discovery/useRankings.js";
export {
  useRanking,
  type RankingOptions,
  type RankingView,
} from "./discovery/useRanking.js";

/* me */
export {
  useFavorites,
  type Favorites,
  type FavoritesOptions,
} from "./me/useFavorites.js";
export {
  useHistory,
  type History,
  type HistoryOptions,
} from "./me/useHistory.js";
export {
  useDietaryPreferences,
  type DietaryPreferences,
} from "./me/useDietaryPreferences.js";
export { useRecordProductView } from "./me/useRecordProductView.js";

/* scan */
export {
  useBarcodeScan,
  type BarcodeScan,
  type BarcodeScanState,
  type ScanErrorReason,
} from "./scan/useBarcodeScan.js";

/* admin */
export {
  useAdminReviewEditQueue,
  type AdminReviewEditQueue,
  type AdminReviewEditQueueOptions,
} from "./admin/useAdminReviewEditQueue.js";

/* session */
export { useSession, type Session } from "./session/useSession.js";
export { useLogin, type Login, type LoginOutcome } from "./session/useLogin.js";
export { useLogout, type Logout } from "./session/useLogout.js";

/* forms */
export { applyValidationProblem } from "./forms/applyValidationProblem.js";
export { fieldMessageOf, type FieldMessage } from "./forms/fieldMessage.js";
export {
  additiveRiskOf,
  criterionOf,
  lifeStageOf,
  speciesOf,
} from "./forms/selectOption.js";
export { useLoginForm, type LoginFormOptions } from "./forms/useLoginForm.js";
export { useProductLookupForm } from "./forms/useProductLookupForm.js";
export {
  useDietaryPreferencesForm,
  type DietaryPreferencesFormOptions,
} from "./forms/useDietaryPreferencesForm.js";
export {
  useReviewEditForm,
  type ReviewEditChangeKind,
  type ReviewEditFormOptions,
} from "./reviewEdits/useReviewEditForm.js";

/* errors */
export { useApiErrorListener } from "./errors/useApiErrorListener.js";
export { API_ERROR_DISMISS_AFTER_MS } from "./errors/apiErrorNotice.js";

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
  type LookupOrigin,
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
  countActiveProductFilters,
  isEmptyProductFilters,
  productFiltersFromParams,
  productFiltersToParams,
  productFiltersToQuery,
  EMPTY_PRODUCT_FILTERS,
  PRODUCT_FILTER_PARAMS,
  type ProductFilterParams,
  type ProductFilters,
  type ProductFiltersQuery,
} from "./products/productFilters.js";
export {
  useProductFilters,
  type ProductFiltersControl,
  type ProductFiltersOptions,
} from "./products/useProductFilters.js";
export {
  useSuggestedSpecies,
  type SuggestedSpecies,
  type SuggestedSpeciesOptions,
} from "./products/useSuggestedSpecies.js";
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
  type DietaryPreferencesOptions,
} from "./me/useDietaryPreferences.js";
export { useRecordProductView } from "./me/useRecordProductView.js";

/* pets */
export {
  usePets,
  type PetRemoval,
  type Pets,
  type PetsOptions,
  type PetView,
} from "./pets/usePets.js";
export {
  birthDateInMode,
  birthModeFromKey,
  birthModeOf,
  localDateOf,
  parseWeightInput,
  weightInputOf,
  type BirthMode,
} from "./pets/petInput.js";

/* scan */
export {
  useBarcodeScan,
  type BarcodeScan,
  type BarcodeScanState,
  type ScanErrorReason,
} from "./scan/useBarcodeScan.js";
export {
  useOcrScan,
  COLLECT_KEEP,
  COLLECT_BUCKETS,
  KEEP_PER_BUCKET,
  bucketOf,
  readingOrder,
  READINGS_PER_SCAN,
  READ_DEADLINE_MS,
  PREPARE_DEADLINE_MS,
  PREPARE_SLOW_MS,
  type CapturedFrame,
  type CapturedPicture,
  type OcrScan,
  type OcrScanOptions,
  type ScanSuggestion,
  type SearchingStep,
} from "./scan/useOcrScan.js";
export { DETAIL_SIDE, sharpnessOf } from "./scan/sharpness.js";
export { BAND_WIDTH_RATIO, bandCropOf } from "./scan/band.js";
export {
  mergeReadings,
  MIN_MERGED_WORD_SCORE,
  type MergedReading,
  type MergedWord,
} from "./scan/mergeReadings.js";
export {
  frameVerdict,
  MIN_LUMA_SPREAD,
  MIN_MEAN_LUMA,
  type FrameVerdict,
  type Luma,
} from "./scan/frameGate.js";
export {
  isWorthRefining,
  normalizeWord,
  refineVerdict,
  MIN_SCAN_TEXT_WORDS,
  type RefineRefusal,
  type RefineVerdict,
} from "./scan/textGate.js";
export {
  FRAME_REJECTIONS,
  noDiagnostics,
  scanDiagnosticFacts,
  SCAN_DIAGNOSTIC_KEYS,
  type ScanDiagnosticFact,
  type ScanDiagnosticKey,
  type ScanDiagnosticWord,
  type FrameRejection,
  type ScanDiagnostics,
  type ScanGeometry,
  type ScanReadingTrace,
} from "./scan/diagnostics.js";
export {
  ARM_WINDOW_MS,
  COLLECT_WINDOW_MS,
  RECOGNISE_CEILING_MS,
  SCAN_PHASES,
  SCAN_PHASE_ESCAPES,
  type PhaseEscape,
  type ScanFailure,
  type ScanPhase,
} from "./scan/scanPhase.js";
export { viewfinderStatus } from "./scan/viewfinderStatus.js";
export type {
  ReaderPhase,
  ViewfinderInput,
  ViewfinderStatus,
} from "./scan/viewfinderStatus.js";
/*
 * The reader itself is **not** re-exported. It is reached through `useOcrScan`,
 * which is the only thing that knows when it is worth running; a screen that
 * imported `recognizeText` straight would be a screen that had its own opinion
 * about when to spend, and there would then be two.
 */
export type {
  OcrImplementation,
  PrepareRecognizer,
  Reading,
  ReaderReadiness,
  RecognizedWord,
  RecognizeText,
  StopRecognizer,
} from "./scan/ocrContract.js";

/* admin */
export {
  useAdminReviewEditQueue,
  type AdminReviewEditQueue,
  type AdminReviewEditQueueOptions,
} from "./admin/useAdminReviewEditQueue.js";
export {
  useAdminProductReportQueue,
  DEFAULT_PRODUCT_REPORT_FILTER,
  type AdminProductReportQueue,
  type AdminProductReportQueueOptions,
} from "./admin/useAdminProductReportQueue.js";
export {
  useCapabilities,
  type CapabilitiesView,
} from "./capabilities/useCapabilities.js";
export {
  useAdminProviderUsage,
  USAGE_POLLING_MS,
  type AdminProviderUsage,
  type ProviderUsageView,
  type UsageAlert,
} from "./admin/useAdminProviderUsage.js";
export {
  reviewEditComparison,
  type CriterionScoreComparisonRow,
  type FlagComparisonRow,
  type RationaleComparisonRow,
  type RecipeComparisonRow,
  type ReviewEditComparisonRow,
} from "./admin/reviewEditComparison.js";
export {
  useReviewEditDecisionForm,
  type ReviewEditDecisionFormOptions,
} from "./admin/useReviewEditDecisionForm.js";
export {
  useProductReportDecisionForm,
  CLOSING_PRODUCT_REPORT_TRANSITIONS,
  type ProductReportDecisionFormOptions,
} from "./admin/useProductReportDecisionForm.js";
export {
  useProductRetirement,
  type ProductRetirement,
  type ProductRetirementOptions,
} from "./admin/useProductRetirement.js";
export {
  useProductRetireForm,
  type ProductRetireFormOptions,
} from "./admin/useProductRetireForm.js";
export {
  applyProductEdit,
  ingredientLine,
  normalizeRecipe,
  previewProductScore,
  scoreProduct,
  type ScorePreview,
  type ScoreSnapshot,
} from "./admin/productEdit.js";
export {
  draftOf,
  prunedEdit,
  useProductEditForm,
  type ProductEditFormOptions,
} from "./admin/useProductEditForm.js";

export {
  decimalFromInput,
  decimalToInput,
  draftFromExtraction,
  emptyProductDraft,
  isBlankDraft,
  parseStoredDraft,
  previewDraftScore,
  readyDraft,
  serializeDraft,
  shopSourceUrl,
  type ProductDraftStorage,
  type ProductDraftValues,
} from "./admin/productCreate.js";
export {
  useProductCreateForm,
  type BarcodeFieldCheck,
  type ExistingProduct,
  type ExtractionFailure,
  type ExtractionState,
  type ProductCreateFormOptions,
  type SourceMode,
} from "./admin/useProductCreateForm.js";

/* product reports */
export {
  useProductReportForm,
  type ProductReportFormOptions,
  type ProductReportOutcome,
} from "./productReports/useProductReportForm.js";

/* session */
export { useSession, type Session } from "./session/useSession.js";
export { useLogin, type Login, type LoginOutcome } from "./session/useLogin.js";
export { useLogout, type Logout } from "./session/useLogout.js";
export {
  useSessionOpener,
  type OpenSession,
} from "./session/useSessionOpener.js";
export {
  useAuthProviders,
  type AuthProvidersView,
} from "./session/useAuthProviders.js";
export {
  useOAuthSignIn,
  type OAuthCallback,
  type OAuthCompleteOutcome,
  type OAuthSignIn,
  type OAuthStartOutcome,
} from "./session/useOAuthSignIn.js";

/* forms */
export { applyValidationProblem } from "./forms/applyValidationProblem.js";
export { fieldMessageOf, type FieldMessage } from "./forms/fieldMessage.js";
export { contractResolver } from "./forms/contractResolver.js";
export {
  decodeValidationMessage,
  encodeValidationMessage,
} from "./forms/validationMessageCodec.js";
export {
  additiveRiskOf,
  criterionOf,
  lifeStageOf,
  petIconKeyOf,
  productCategoryOf,
  productFormOf,
  productTargetOf,
  speciesOf,
} from "./forms/selectOption.js";
export { useLoginForm, type LoginFormOptions } from "./forms/useLoginForm.js";
export {
  useRegisterForm,
  type RegisterFormOptions,
} from "./forms/useRegisterForm.js";
export {
  useForgotPasswordForm,
  type ForgotPasswordFormOptions,
} from "./forms/useForgotPasswordForm.js";
export {
  useResetPasswordForm,
  type ResetPasswordFailure,
  type ResetPasswordFormOptions,
} from "./forms/useResetPasswordForm.js";
export {
  useChangePasswordForm,
  type ChangePasswordFormOptions,
} from "./forms/useChangePasswordForm.js";
export { useProductLookupForm } from "./forms/useProductLookupForm.js";
export {
  useLookupNameForm,
  type LookupNameFormValues,
} from "./forms/useLookupNameForm.js";
export {
  useDietaryPreferencesForm,
  type DietaryPreferencesFormOptions,
} from "./forms/useDietaryPreferencesForm.js";
export { usePetForm, type PetFormOptions } from "./forms/usePetForm.js";
export {
  useReviewEditForm,
  type ReviewEditChangeKind,
  type ReviewEditFormOptions,
} from "./reviewEdits/useReviewEditForm.js";

/* errors */
export { useApiErrorListener } from "./errors/useApiErrorListener.js";
export { API_ERROR_DISMISS_AFTER_MS } from "./errors/apiErrorNotice.js";

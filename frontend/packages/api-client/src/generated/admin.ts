// @generated — do not edit.
// Written by `npm run api:codegen` from contracts/openapi.json.
// Change the contract in contracts/src/, run `npm run contracts:build`, then regenerate.

import { baseApi as api } from "../baseApi";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    listProductReports: build.query<
      ListProductReportsApiResponse,
      ListProductReportsApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/product-reports`,
        params: {
          page: queryArg.page,
          pageSize: queryArg.pageSize,
          status: queryArg.status,
        },
      }),
    }),
    setProductReportStatus: build.mutation<
      SetProductReportStatusApiResponse,
      SetProductReportStatusApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/product-reports/${queryArg.reportId}/status`,
        method: "POST",
        body: queryArg.updateProductReportStatusRequest,
      }),
    }),
    createProduct: build.mutation<
      CreateProductApiResponse,
      CreateProductApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/products`,
        method: "POST",
        body: queryArg.createProductRequest,
      }),
    }),
    extractProduct: build.mutation<
      ExtractProductApiResponse,
      ExtractProductApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/products/extract`,
        method: "POST",
        body: queryArg.extractProductRequest,
      }),
    }),
    updateProduct: build.mutation<
      UpdateProductApiResponse,
      UpdateProductApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/products/${queryArg.productId}`,
        method: "PATCH",
        body: queryArg.updateProductRequest,
      }),
    }),
    retireProduct: build.mutation<
      RetireProductApiResponse,
      RetireProductApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/products/${queryArg.productId}/retire`,
        method: "POST",
        body: queryArg.retireProductRequest,
      }),
    }),
    listReviewEdits: build.query<
      ListReviewEditsApiResponse,
      ListReviewEditsApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/review-edits`,
        params: {
          page: queryArg.page,
          pageSize: queryArg.pageSize,
          status: queryArg.status,
        },
      }),
    }),
    approveReviewEdit: build.mutation<
      ApproveReviewEditApiResponse,
      ApproveReviewEditApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/review-edits/${queryArg.reviewEditId}/approve`,
        method: "POST",
      }),
    }),
    rejectReviewEdit: build.mutation<
      RejectReviewEditApiResponse,
      RejectReviewEditApiArg
    >({
      query: (queryArg) => ({
        url: `/api/admin/review-edits/${queryArg.reviewEditId}/reject`,
        method: "POST",
        body: queryArg.rejectReviewEditRequest,
      }),
    }),
    getProviderUsage: build.query<
      GetProviderUsageApiResponse,
      GetProviderUsageApiArg
    >({
      query: () => ({ url: `/api/admin/usage` }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as generatedAdminApi };
export type ListProductReportsApiResponse =
  /** status 200 A page of reports */ ListProductReportsResponse;
export type ListProductReportsApiArg = {
  /** Page to read, starting from 1 */
  page?: number;
  /** How many items the page holds */
  pageSize?: number;
  /** Keep only the reports in this state. Missing means all of them. */
  status?: ProductReportStatus & unknown;
};
export type SetProductReportStatusApiResponse =
  /** status 200 The report, where it now is */ ProductReport;
export type SetProductReportStatusApiArg = {
  /** Public identifier of a resource */
  reportId: Id;
  /** Where the report goes, and why */
  updateProductReportStatusRequest: UpdateProductReportStatusRequest;
};
export type CreateProductApiResponse =
  /** status 201 The product, its first evaluation and the trace */ CreateProductResponse;
export type CreateProductApiArg = {
  /** The product, as written down */
  createProductRequest: CreateProductRequest;
};
export type ExtractProductApiResponse =
  /** status 200 The draft, to be reviewed */ ExtractProductResponse;
export type ExtractProductApiArg = {
  /** The address of the page */
  extractProductRequest: ExtractProductRequest;
};
export type UpdateProductApiResponse =
  /** status 200 The corrected product, its new evaluation and the trace */ UpdateProductResponse;
export type UpdateProductApiArg = {
  /** Public identifier of a resource */
  productId: Id;
  /** What changes, and why */
  updateProductRequest: UpdateProductRequest;
};
export type RetireProductApiResponse =
  /** status 200 What was done, and by whom */ ProductChange;
export type RetireProductApiArg = {
  /** Public identifier of a resource */
  productId: Id;
  /** Why it is withdrawn */
  retireProductRequest: RetireProductRequest;
};
export type ListReviewEditsApiResponse =
  /** status 200 A page of proposals */ ListReviewEditsResponse;
export type ListReviewEditsApiArg = {
  /** Page to read, starting from 1 */
  page?: number;
  /** How many items the page holds */
  pageSize?: number;
  /** Keep only the proposals in this state. Missing means all of them. */
  status?: ReviewEditStatus & unknown;
};
export type ApproveReviewEditApiResponse =
  /** status 200 The proposal, now approved */ ReviewEdit;
export type ApproveReviewEditApiArg = {
  /** Public identifier of a resource */
  reviewEditId: Id;
};
export type RejectReviewEditApiResponse =
  /** status 200 The proposal, now rejected */ ReviewEdit;
export type RejectReviewEditApiArg = {
  /** Public identifier of a resource */
  reviewEditId: Id;
  /** Why the proposal is rejected */
  rejectReviewEditRequest: RejectReviewEditRequest;
};
export type GetProviderUsageApiResponse =
  /** status 200 The counter of the month */ ProviderUsageReport;
export type GetProviderUsageApiArg = void;
export type AnalyticalConstituents = {
  /** Crude ash, the inorganic matter */
  ash?: number;
  /** Every value of this panel is read per 100 g of food as sold. Said here, not left as an unwritten convention. */
  basis: "per_100g";
  /** Carbohydrate as declared or as computed by difference. When missing, the domain estimates it. */
  carbohydrateEstimate?: number;
  /** Energy of 100 g of food as sold. When missing, the domain estimates it from the macronutrients. */
  energyKcalPer100g?: number;
  /** Crude fat and oils */
  fat?: number;
  /** Crude fibre */
  fibre?: number;
  /** Water */
  moisture?: number;
  /** Crude protein */
  protein?: number;
};
export type ProductCategory =
  | "dry_complete"
  | "wet_complete"
  | "raw"
  | "treats"
  | "supplements"
  | "complementary";
export type IsoDateTime = string;
export type ProductForm = "dry" | "wet" | "raw" | "treat" | "supplement";
export type Id = string;
export type LifeStage = "puppy_kitten" | "adult" | "senior" | "all";
export type Ingredient = {
  /** Family the ingredient belongs to, from `classifyIngredient` of the shared domain */
  category:
    | "named_meat"
    | "meat_meal"
    | "animal_by_product"
    | "grain"
    | "refined_grain"
    | "legume"
    | "vegetable"
    | "fruit"
    | "fat_oil"
    | "fibre"
    | "additive_artificial"
    | "additive_natural"
    | "vitamin_mineral"
    | "preservative_artificial"
    | "sweetener"
    | "unknown";
  /** Whether the label names the species it comes from (`chicken`) instead of a generic group (`meat and animal derivatives`) */
  isNamedSource: boolean;
  /** The label, as printed, in the language of the package */
  name: string;
  /** Share declared on the label. Missing when the label does not say. */
  percentage?: number;
  /** Place in the composition, starting from 1. The order is the order of the label, which is by decreasing weight. */
  position: number;
};
export type Recipe = {
  /** How much of the recipe carries a declared percentage. 100 means every ingredient says its share. */
  declaredPercentageCoverage: number;
  /** The composition, in the order of the label: position 1 weighs the most */
  ingredients: Ingredient[];
  /** What the label adds and the fields above cannot hold */
  notes?: string;
};
export type SourceRef = {
  /** What kind of site it is */
  kind: "manufacturer" | "retailer" | "database" | "other";
  retrievedAt: IsoDateTime & unknown;
  /** Title of the page, when it has one */
  title?: string;
  /** Page the information was read from */
  url: string;
};
export type Species = "dog" | "cat";
export type ProductTarget =
  | "neutered"
  | "weight_control"
  | "sensitive_digestion"
  | "hairball"
  | "indoor"
  | "hypoallergenic"
  | "joint_support";
export type Product = {
  analyticalConstituents: AnalyticalConstituents;
  /** EAN or UPC, digits only */
  barcode?: string;
  brand: string;
  category: ProductCategory;
  createdAt: IsoDateTime;
  form: ProductForm;
  id: Id;
  /** Picture of the package, when a source has one */
  imageUrl?: string;
  lifeStage: LifeStage;
  name: string;
  recipe: Recipe;
  /** Where the product was read from */
  sources: SourceRef[];
  species: Species;
  /** The claims the label makes about who the food is for. Always present: an empty array means the label declares none. It is never `undefined`, so no client has to tell «missing» from «none». */
  targets: ProductTarget[];
  updatedAt: IsoDateTime;
};
export type ProductReportStatus =
  "open" | "in_review" | "resolved" | "dismissed";
export type ProductReport = {
  /** What the administrator wrote when they closed it. Required on `resolved` and on `dismissed`: a decision with no reason cannot be reviewed later. */
  adminNote?: string;
  /** What is wrong with this product, in the words of whoever saw it */
  comment: string;
  createdAt: IsoDateTime;
  decidedAt?: IsoDateTime & unknown;
  decidedBy?: Id & unknown;
  id: Id;
  productId: Id & unknown;
  reportedBy: Id & unknown;
  status: ProductReportStatus;
};
export type AdminProductReport = {
  /** How many reports of this product are still open, this one included. It exists only here: the public sheet never carries it. */
  openReportCount: number;
  product: Product;
  report: ProductReport;
};
export type PaginationMeta = {
  /** Page this answer holds */
  page: number;
  /** How many items the page holds */
  pageSize: number;
  /** Items in the whole collection */
  total: number;
  /** How many pages the collection takes */
  totalPages: number;
};
export type ListProductReportsResponse = {
  items: AdminProductReport[];
  meta: PaginationMeta;
};
export type ProblemCode =
  | "validation_failed"
  | "unauthorized"
  | "forbidden"
  | "invalid_credentials"
  | "session_expired"
  | "email_taken"
  | "reset_token_invalid"
  | "reset_token_expired"
  | "wrong_password"
  | "oauth_state_invalid"
  | "oauth_provider_unavailable"
  | "oauth_provider_not_enabled"
  | "not_found"
  | "product_not_found"
  | "evaluation_not_found"
  | "lookup_not_found"
  | "lookup_expired"
  | "review_edit_not_found"
  | "review_edit_not_pending"
  | "product_report_not_found"
  | "product_report_not_open"
  | "product_report_limit_reached"
  | "ranking_not_found"
  | "favorite_already_exists"
  | "history_entry_not_found"
  | "pet_not_found"
  | "conflict"
  | "duplicate_product"
  | "rate_limited"
  | "payload_too_large"
  | "ai_unavailable"
  | "ai_invalid_response"
  | "backend_unavailable"
  | "internal_error";
export type Problem = {
  code: ProblemCode;
  /** Human readable explanation of this one occurrence. Never holds internal messages, exceptions or stack traces. */
  detail?: string;
  /** URI reference of the occurrence, usually the request path */
  instance?: string;
  /** The HTTP status code, repeated inside the body */
  status: number;
  /** Short, human readable summary of the problem type */
  title: string;
  /** Identifier of the request, to find it again in the logs */
  traceId?: string;
  /** URI reference that identifies the problem type */
  type: string;
};
export type ValidationMessageParams = {
  maximum?: number;
  minimum?: number;
};
export type ValidationIssue = {
  /** Machine readable reason: the Zod issue code or a domain rule */
  code: string;
  /** English, written by Zod, for a log and for a developer. NEVER shown to a person: the sentence comes from `key` through the dictionary of the client. */
  debugMessage: string;
  /** Stable key of the message to show under the field, from `VALIDATION_MESSAGE_KEYS`. The sentence is the client's. A key the client does not know becomes a generic one. */
  key: string;
  params: ValidationMessageParams;
  /** Dotted path of the field at fault, empty when the whole body is at fault. This is what a form passes to `setError`. */
  path: string;
};
export type ValidationProblem = Problem & {
  code?: "validation_failed";
  issues: ValidationIssue[];
};
export type ProductReportTransition = "in_review" | "resolved" | "dismissed";
export type UpdateProductReportStatusRequest = {
  /** Why it is being closed. Required for `resolved` and `dismissed`. */
  note?: string;
  status: ProductReportTransition;
};
export type ProductChangeAction = "created" | "retired" | "updated";
export type ProductChange = {
  action: ProductChangeAction;
  actorId: Id & unknown;
  createdAt: IsoDateTime;
  evaluationId?: Id & unknown;
  id: Id;
  productId: Id & unknown;
  /** Why the administrator did it. Kept, and readable later. */
  reason: string;
};
export type AdditiveCategory =
  | "flavour"
  | "colour"
  | "preservative"
  | "antioxidant"
  | "emulsifier"
  | "sweetener"
  | "thickener"
  | "other";
export type AdditiveRisk = "none" | "limited" | "moderate" | "high";
export type Additive = {
  category: AdditiveCategory;
  /** Stable identifier: the E number when there is one, otherwise a slug of the label (`e320`, `artificial_flavour`) */
  code: string;
  /** Stable key of the description, such as `additive.e320`. A key, never the sentence. */
  descriptionKey: string;
  /** The additive as the package names it */
  name: string;
  risk: AdditiveRisk;
  /** Where the risk assessment comes from */
  sources?: SourceRef[];
};
export type ScoreBand = "excellent" | "good" | "mediocre" | "poor" | "bad";
export type ScoreCriterion =
  | "ingredientQuality"
  | "proteinSource"
  | "transparency"
  | "nutritionalAdequacy"
  | "carbohydrateLoad"
  | "additives"
  | "energyDensity";
export type CriterionDirection = "positive" | "negative";
export type FindingCode =
  | "recipe_empty"
  | "first_ingredient_named_meat"
  | "first_ingredient_low_quality"
  | "no_named_meat"
  | "ingredient_quality_high"
  | "ingredient_quality_moderate"
  | "ingredient_quality_low"
  | "animal_protein_first"
  | "named_animal_source"
  | "multiple_named_animal_sources"
  | "unnamed_animal_by_product"
  | "no_animal_protein"
  | "protein_above_target"
  | "protein_near_target"
  | "protein_below_target"
  | "protein_not_declared"
  | "carbohydrate_low"
  | "carbohydrate_moderate"
  | "carbohydrate_high"
  | "carbohydrate_estimated_from_ingredients"
  | "carbohydrate_not_declared"
  | "refined_grain_in_top_three"
  | "carbohydrate_source_first"
  | "no_artificial_additives"
  | "artificial_additive_present"
  | "artificial_preservative_present"
  | "added_sweetener_present"
  | "percentages_fully_declared"
  | "percentages_partially_declared"
  | "percentages_not_declared"
  | "analytical_constituents_complete"
  | "analytical_constituents_incomplete"
  | "animal_sources_named"
  | "protein_meets_requirement"
  | "protein_generous"
  | "protein_below_requirement"
  | "fat_meets_requirement"
  | "fat_generous"
  | "fat_below_requirement"
  | "fat_not_declared"
  | "vitamin_mineral_premix_present"
  | "high_ash"
  | "energy_declared"
  | "energy_estimated_from_macronutrients"
  | "energy_not_declared"
  | "energy_balanced"
  | "energy_rich"
  | "energy_too_high";
export type CriterionLabelKey =
  | "ingredientQuality.good"
  | "ingredientQuality.mixed"
  | "ingredientQuality.poor"
  | "ingredientQuality.unknown"
  | "proteinSource.named"
  | "proteinSource.mixed"
  | "proteinSource.generic"
  | "proteinSource.unknown"
  | "transparency.detailed"
  | "transparency.partial"
  | "transparency.opaque"
  | "transparency.unknown"
  | "nutritionalAdequacy.complete"
  | "nutritionalAdequacy.acceptable"
  | "nutritionalAdequacy.insufficient"
  | "nutritionalAdequacy.unknown"
  | "carbohydrateLoad.low"
  | "carbohydrateLoad.moderate"
  | "carbohydrateLoad.high"
  | "carbohydrateLoad.unknown"
  | "additives.none"
  | "additives.few"
  | "additives.many"
  | "additives.unknown"
  | "energyDensity.balanced"
  | "energyDensity.rich"
  | "energyDensity.tooCaloric"
  | "energyDensity.unknown";
export type CriterionLevel = "good" | "moderate" | "bad";
export type MeasureUnit =
  "percent" | "gram" | "kcal" | "count" | "ratio" | "none";
export type Measurement = {
  unit: MeasureUnit;
  /** The measured value */
  value: number;
};
export type ScaleBand = {
  /** Where the band starts, included */
  from: number;
  level: CriterionLevel;
  /** Where the band ends, excluded. `null` is the open band at the end of the axis. */
  to: number | null;
};
export type CriterionScale = {
  /** The bands, in order, from `min` upwards */
  bands: ScaleBand[];
  /** End of the axis as it is drawn. With `openEnded` it is the `800+` mark, not a ceiling. */
  max: number;
  /** Start of the axis */
  min: number;
  /** Whether the last band runs past `max` */
  openEnded: boolean;
};
export type CriterionScore = {
  criterion: ScoreCriterion;
  direction: CriterionDirection;
  /** Why the criterion got this score, as stable keys */
  findings: FindingCode[];
  labelKey: CriterionLabelKey;
  level: CriterionLevel;
  measured: Measurement & (object | null);
  scale: CriterionScale & (object | null);
  /** Score of this criterion alone, from 0 to 100 */
  score: number;
  /** How much the criterion counts in the overall score. The seven weights add up to 1. */
  weight: number;
};
export type IngredientFlagCode =
  | "unnamed_animal_by_product"
  | "unnamed_animal_source"
  | "refined_grain"
  | "unrecognised_ingredient";
export type FlagSeverity = "info" | "caution" | "warning";
export type IngredientFlag = {
  code: IngredientFlagCode;
  /** The ingredient, with the label it carries in the recipe */
  ingredientName: string;
  severity: FlagSeverity;
};
export type Grade = "A" | "B" | "C" | "D" | "E";
export type Evaluation = {
  /** The additives found in the recipe, each with its own card */
  additives: Additive[];
  band: ScoreBand;
  createdAt: IsoDateTime;
  /** All seven criteria, never a subset */
  criteria: CriterionScore[];
  /** What is worth pointing out about the ingredients that are not additives */
  flags: IngredientFlag[];
  grade: Grade;
  id: Id;
  /** The weighted average of the seven criteria, from 0 to 100 */
  overallScore: number;
  productId: Id & unknown;
  /** The reasoning in plain words. Written by the AI, by a human after an approved edit, or stated by the engine itself when no AI answered. It explains the score, it does not decide it. */
  rationale: string;
  /** Who wrote the reasoning: the AI, a person, or the scoring engine itself — `engine` means the grade was computed and nobody wrote a sentence about it */
  rationaleSource: "ai" | "human" | "engine";
  /** Version of the scoring engine that produced this, so old scores stay readable */
  scoringVersion: string;
  supersededBy?: Id & unknown;
  supersedes?: Id & unknown;
  /** 1 for the first evaluation, then one more at every approved edit */
  version: number;
};
export type CreateProductResponse = {
  change: ProductChange;
  evaluation: Evaluation & unknown;
  product: Product;
};
export type DuplicateProductProblem = Problem & {
  code?: "duplicate_product";
  /** The product that is already in the catalogue */
  existing: {
    /** EAN or UPC, digits only */
    barcode?: string;
    brand: string;
    id: Id;
    /** What made it the same product: its barcode, or brand and name */
    matchedBy: "barcode" | "name";
    name: string;
  };
};
export type CreateProductRequest = {
  analyticalConstituents: AnalyticalConstituents;
  /** EAN or UPC, digits only */
  barcode?: string;
  brand: string;
  category: ProductCategory;
  form: ProductForm;
  /** Picture of the package, when a source has one */
  imageUrl?: string;
  lifeStage: LifeStage;
  name: string;
  recipe: Recipe;
  /** Where the data was read from. At least one: the page of the online shop, or the physical shop with the day. */
  sources: SourceRef[];
  species: Species;
  /** The claims the label makes about who the food is for. Always present: an empty array means the label declares none. It is never `undefined`, so no client has to tell «missing» from «none». */
  targets: ProductTarget[];
};
export type ProductDraft = {
  analyticalConstituents: AnalyticalConstituents;
  /** EAN or UPC, digits only */
  barcode?: string;
  brand: string;
  category: ProductCategory;
  form: ProductForm;
  lifeStage: LifeStage;
  name: string;
  recipe: Recipe;
  /** Where the product was read from */
  sources: SourceRef[];
  species: Species;
  /** The claims the label makes about who the food is for. Always present: an empty array means the label declares none. It is never `undefined`, so no client has to tell «missing» from «none». */
  targets: ProductTarget[];
};
export type ExtractProductResponse = {
  draft: ProductDraft;
};
export type ExtractProductRequest = {
  /** Address of the page of the product, in an online shop or on a maker's site */
  url: string;
};
export type UpdateProductResponse = {
  change: ProductChange;
  evaluation: Evaluation & unknown;
  product: Product;
};
export type ProductEdit = {
  analyticalConstituents?: AnalyticalConstituents;
  brand?: string;
  category?: ProductCategory;
  form?: ProductForm;
  /** Picture of the package, when a source has one */
  imageUrl?: string;
  lifeStage?: LifeStage;
  name?: string;
  recipe?: Recipe;
  species?: Species;
  /** The claims the label makes about who the food is for. Always present: an empty array means the label declares none. It is never `undefined`, so no client has to tell «missing» from «none». */
  targets?: ProductTarget[];
};
export type UpdateProductRequest = {
  changes: ProductEdit;
  /** Why the administrator did it. Kept, and readable later. */
  reason: string;
};
export type RetireProductRequest = {
  /** Why the administrator did it. Kept, and readable later. */
  reason: string;
};
export type CriterionScoreChange = {
  criterion: ScoreCriterion;
  field: "criterionScore";
  /** The score the criterion should have, from 0 to 100 */
  score: number;
};
export type FlagChange = {
  /** Whether the flag should appear or go */
  action: "add" | "remove";
  code: IngredientFlagCode;
  field: "flag";
  /** The ingredient the flag is about */
  ingredientName: string;
  severity: FlagSeverity;
};
export type RationaleChange = {
  field: "rationale";
  /** The reasoning as the proposal would write it */
  rationale: string;
};
export type RecipeChange = {
  field: "recipe";
  recipe: Recipe & unknown;
};
export type ReviewEditChange =
  | ({
      field: "criterionScore";
    } & CriterionScoreChange)
  | ({
      field: "flag";
    } & FlagChange)
  | ({
      field: "rationale";
    } & RationaleChange)
  | ({
      field: "recipe";
    } & RecipeChange);
export type ReviewEditStatus = "pending" | "approved" | "rejected";
export type ReviewEdit = {
  /** What the proposal would change */
  changes: ReviewEditChange[];
  createdAt: IsoDateTime;
  decidedAt?: IsoDateTime & unknown;
  decidedBy?: Id & unknown;
  evaluationId: Id & unknown;
  id: Id;
  productId: Id & unknown;
  proposedBy: Id & unknown;
  /** Why the change is proposed. This is the argument of the proposal, not the reasoning of the evaluation. */
  rationale: string;
  /** Why it was rejected, shown to whoever proposed it */
  rejectionReason?: string;
  resultingEvaluationId?: Id & unknown;
  status: ReviewEditStatus;
};
export type ListReviewEditsResponse = {
  items: ReviewEdit[];
  meta: PaginationMeta;
};
export type RejectReviewEditRequest = {
  /** Why it is rejected. It is shown to whoever proposed it. */
  reason: string;
};
export type UsageExhaustionKind = "exhausted" | "refused";
export type UsageExhaustion = {
  at: IsoDateTime & unknown;
  /** The status the provider answered, as it answered it */
  httpStatus: number;
  kind: UsageExhaustionKind;
} | null;
export type UsageService = "ai" | "search";
export type ProviderUsage = {
  /** Declared plus estimated, divided by the calls that carry a cost; `null` when none does */
  averageCostUsd: number | null;
  /** What the configuration allows for the month; `null` when nobody configured one */
  budgetUsd: number | null;
  /** Every call of the month, successful or not */
  calls: number;
  /** The sum of the costs the **provider declared** in its own answers */
  declaredCostUsd: number;
  /** The sum of the costs **we estimated** from a tariff of the configuration. Never added to the line above */
  estimatedCostUsd: number;
  exhaustion: UsageExhaustion;
  /** The calls that did not end well: a refusal, a bad answer, a timeout */
  failedCalls: number;
  lastCallAt: IsoDateTime & (string | null);
  /** How our ledger names the provider (`http` for the model, `exa` for the search). Never a key */
  provider: string;
  /** `budgetUsd` minus the two costs, never below zero; `null` when there is no budget — a percentage is never invented */
  remainingUsd: number | null;
  service: UsageService;
  /** The calls with no cost of either kind: the provider declared none and no tariff is configured. They are in `calls` and in no sum */
  uncostedCalls: number;
};
export type ProviderUsageReport = {
  ai: ProviderUsage;
  /** The calendar month counted, in UTC */
  month: string;
  periodEnd: IsoDateTime & unknown;
  periodStart: IsoDateTime & unknown;
  search: ProviderUsage;
};
export const {
  useListProductReportsQuery,
  useLazyListProductReportsQuery,
  useSetProductReportStatusMutation,
  useCreateProductMutation,
  useExtractProductMutation,
  useUpdateProductMutation,
  useRetireProductMutation,
  useListReviewEditsQuery,
  useLazyListReviewEditsQuery,
  useApproveReviewEditMutation,
  useRejectReviewEditMutation,
  useGetProviderUsageQuery,
  useLazyGetProviderUsageQuery,
} = injectedRtkApi;

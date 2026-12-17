// @generated — do not edit.
// Written by `npm run api:codegen` from contracts/openapi.json.
// Change the contract in contracts/src/, run `npm run contracts:build`, then regenerate.

import { baseApi as api } from "../baseApi";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    createLookup: build.mutation<CreateLookupApiResponse, CreateLookupApiArg>({
      query: (queryArg) => ({
        url: `/api/lookups`,
        method: "POST",
        body: queryArg.createLookupRequest,
      }),
    }),
    getLookup: build.query<GetLookupApiResponse, GetLookupApiArg>({
      query: (queryArg) => ({ url: `/api/lookups/${queryArg.lookupId}` }),
    }),
    selectLookupCandidate: build.mutation<
      SelectLookupCandidateApiResponse,
      SelectLookupCandidateApiArg
    >({
      query: (queryArg) => ({
        url: `/api/lookups/${queryArg.lookupId}/select`,
        method: "POST",
        body: queryArg.selectCandidateRequest,
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as generatedLookupsApi };
export type CreateLookupApiResponse =
  /** status 201 Where the search is */ LookupResult;
export type CreateLookupApiArg = {
  /** A search text, a barcode, or both */
  createLookupRequest: CreateLookupRequest;
};
export type GetLookupApiResponse =
  /** status 200 Where the search is */ LookupResult;
export type GetLookupApiArg = {
  /** Public identifier of a resource */
  lookupId: Id;
};
export type SelectLookupCandidateApiResponse =
  /** status 200 Where the search is after the choice */ LookupResult;
export type SelectLookupCandidateApiArg = {
  /** Public identifier of a resource */
  lookupId: Id;
  /** The candidate the user picked, or none of them */
  selectCandidateRequest: SelectCandidateRequest;
};
export type Id = string;
export type ProductForm = "dry" | "wet" | "raw" | "treat" | "supplement";
export type Species = "dog" | "cat";
export type ProductCandidate = {
  brand: string;
  candidateId: Id & unknown;
  /** How close the AI thinks this is, from 0 to 1 */
  confidence: number;
  form?: ProductForm;
  /** Picture of the package, when the source has one */
  imageUrl?: string;
  /** Why it was proposed, in the words of the AI */
  matchReason: string;
  name: string;
  /** Page the candidate was found on */
  sourceUrl: string;
  species?: Species;
};
export type LookupCandidates = {
  /** The closest products, at most three */
  candidates: ProductCandidate[];
  lookupId: Id;
  status: "candidates";
};
export type LookupFailureReason =
  "ai_unavailable" | "ai_invalid_response" | "extraction_failed" | "timeout";
export type LookupFailed = {
  failureReason: LookupFailureReason;
  lookupId: Id;
  status: "failed";
};
export type LookupNotFoundReason =
  "no_match" | "not_pet_food" | "invalid_barcode" | "name_needed";
export type LookupNotFound = {
  lookupId: Id;
  reason: LookupNotFoundReason;
  status: "not_found";
};
export type LookupPending = {
  lookupId: Id;
  status: "pending";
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
export type IsoDateTime = string;
export type SourceRef = {
  /** What kind of site it is */
  kind: "manufacturer" | "retailer" | "database" | "other";
  retrievedAt: IsoDateTime & unknown;
  /** Title of the page, when it has one */
  title?: string;
  /** Page the information was read from */
  url: string;
};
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
export type LookupResolved = {
  evaluation: Evaluation;
  lookupId: Id;
  product: Product;
  status: "resolved";
};
export type LookupResult =
  | ({
      status: "candidates";
    } & LookupCandidates)
  | ({
      status: "failed";
    } & LookupFailed)
  | ({
      status: "not_found";
    } & LookupNotFound)
  | ({
      status: "pending";
    } & LookupPending)
  | ({
      status: "resolved";
    } & LookupResolved);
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
export type CreateLookupRequest = {
  /** EAN or UPC read from the package */
  barcode?: string;
  /** Free text: brand, name, whatever is on the package */
  query?: string;
  species?: Species & unknown;
};
export type CandidateChoicePicked = {
  candidateId: Id & unknown;
  kind: "candidate";
};
export type CandidateChoiceNone = {
  kind: "none";
};
export type CandidateChoice =
  | ({
      kind: "candidate";
    } & CandidateChoicePicked)
  | ({
      kind: "none";
    } & CandidateChoiceNone);
export type SelectCandidateRequest = {
  choice: CandidateChoice;
};
export const {
  useCreateLookupMutation,
  useGetLookupQuery,
  useLazyGetLookupQuery,
  useSelectLookupCandidateMutation,
} = injectedRtkApi;

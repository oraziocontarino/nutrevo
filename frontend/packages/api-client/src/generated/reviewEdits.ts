// @generated — do not edit.
// Written by `npm run api:codegen` from contracts/openapi.json.
// Change the contract in contracts/src/, run `npm run contracts:build`, then regenerate.

import { baseApi as api } from "../baseApi";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    listEvaluationReviewEdits: build.query<
      ListEvaluationReviewEditsApiResponse,
      ListEvaluationReviewEditsApiArg
    >({
      query: (queryArg) => ({
        url: `/api/evaluations/${queryArg.evaluationId}/edits`,
        params: {
          page: queryArg.page,
          pageSize: queryArg.pageSize,
        },
      }),
    }),
    submitReviewEdit: build.mutation<
      SubmitReviewEditApiResponse,
      SubmitReviewEditApiArg
    >({
      query: (queryArg) => ({
        url: `/api/evaluations/${queryArg.evaluationId}/edits`,
        method: "POST",
        body: queryArg.submitReviewEditRequest,
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as generatedReviewEditsApi };
export type ListEvaluationReviewEditsApiResponse =
  /** status 200 A page of decided proposals */ ListDecidedReviewEditsResponse;
export type ListEvaluationReviewEditsApiArg = {
  /** Public identifier of a resource */
  evaluationId: Id;
  /** Page to read, starting from 1 */
  page?: number;
  /** How many items the page holds */
  pageSize?: number;
};
export type SubmitReviewEditApiResponse =
  /** status 201 The proposal, waiting to be decided */ ReviewEdit;
export type SubmitReviewEditApiArg = {
  /** Public identifier of a resource */
  evaluationId: Id;
  /** What should change, and why */
  submitReviewEditRequest: SubmitReviewEditRequest;
};
export type ScoreCriterion =
  | "ingredientQuality"
  | "proteinSource"
  | "transparency"
  | "nutritionalAdequacy"
  | "carbohydrateLoad"
  | "additives"
  | "energyDensity";
export type CriterionScoreChange = {
  criterion: ScoreCriterion;
  field: "criterionScore";
  /** The score the criterion should have, from 0 to 100 */
  score: number;
};
export type IngredientFlagCode =
  | "unnamed_animal_by_product"
  | "unnamed_animal_source"
  | "refined_grain"
  | "unrecognised_ingredient";
export type FlagSeverity = "info" | "caution" | "warning";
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
export type IsoDateTime = string;
export type Id = string;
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
export type DecidedReviewEdit = ReviewEdit & {
  /** Only a decided proposal is served publicly: a `pending` one is never listed on an evaluation */
  status?: "approved" | "rejected";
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
export type ListDecidedReviewEditsResponse = {
  items: DecidedReviewEdit[];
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
export type SubmitReviewEditRequest = {
  changes: ReviewEditChange[];
  /** Why the change is proposed */
  rationale: string;
};
export const {
  useListEvaluationReviewEditsQuery,
  useLazyListEvaluationReviewEditsQuery,
  useSubmitReviewEditMutation,
} = injectedRtkApi;

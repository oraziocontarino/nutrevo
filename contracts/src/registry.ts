/**
 * The OpenAPI registry: every schema becomes a component, every endpoint a path.
 *
 * This file is the only description of the HTTP surface of Nutrevo. From it
 * `openapi.ts` writes `contracts/openapi.json`, from which the frontend generates its
 * RTK Query client; the backend validates with the very same schemas.
 *
 * Three rules hold for every operation, and `registry.test.ts` checks them:
 *  - `operationId` is required, unique and stable: it is the name of the generated
 *    hook, and changing one breaks the callers of web and mobile alike;
 *  - `tags` holds exactly one tag, which decides the generated file;
 *  - at least one error answer is declared, with `ProblemSchema` as
 *    `application/problem+json`, and the `code` it carries is in `ProblemCodeSchema`.
 *
 * Every path starts with `/api`, the way it is served behind nginx.
 */
import { CapabilitiesSchema } from "./schemas/capabilities.js";
import {
  OpenAPIRegistry,
  type ResponseConfig,
} from "@asteasolutions/zod-to-openapi";
import type { ZodType } from "zod";
import {
  HealthSchema,
  IdSchema,
  IsoDateTimeSchema,
  PaginationMetaSchema,
  PaginationQuerySchema,
} from "./schemas/common.js";
import {
  ProblemCodeSchema,
  ProblemSchema,
  ValidationIssueSchema,
  ValidationProblemSchema,
  type ProblemCode,
} from "./schemas/problem.js";
import {
  AuthProvidersSchema,
  ChangePasswordRequestSchema,
  LoginRequestSchema,
  LoginResponseSchema,
  OAuthCallbackRequestSchema,
  OAuthProviderPathParamsSchema,
  OAuthProviderSchema,
  OAuthStartQuerySchema,
  OAuthStartSchema,
  PasswordResetRequestedSchema,
  RefreshRequestSchema,
  RegisterRequestSchema,
  RequestPasswordResetRequestSchema,
  ResetPasswordRequestSchema,
  RoleSchema,
  SessionUserSchema,
} from "./schemas/auth.js";
import {
  AnalyticalConstituentsSchema,
  IngredientSchema,
  LifeStageSchema,
  ListProductsQuerySchema,
  ListProductsResponseSchema,
  ProductCandidateSchema,
  ProductCategorySchema,
  ProductFormSchema,
  ProductPathParamsSchema,
  ProductSchema,
  ProductTargetSchema,
  RecipeSchema,
  SourceRefSchema,
  SpeciesSchema,
} from "./schemas/product.js";
import {
  AdditiveCategorySchema,
  AdditiveRiskSchema,
  AdditiveSchema,
} from "./schemas/additive.js";
import {
  CriterionDirectionSchema,
  CriterionLabelKeySchema,
  CriterionLevelSchema,
  CriterionScaleSchema,
  CriterionScoreSchema,
  EvaluationPathParamsSchema,
  EvaluationSchema,
  FindingCodeSchema,
  FlagSeveritySchema,
  GradeSchema,
  IngredientFlagCodeSchema,
  IngredientFlagSchema,
  MeasureUnitSchema,
  MeasurementSchema,
  ScaleBandSchema,
  ScoreBandSchema,
  ScoreCriterionSchema,
} from "./schemas/evaluation.js";
import {
  AlternativeReasonSchema,
  AlternativeSchema,
  ListAlternativesResponseSchema,
  ListRankingCategoriesResponseSchema,
  RankingCategorySchema,
  RankingEntrySchema,
  RankingPathParamsSchema,
  RankingQuerySchema,
  RankingSchema,
} from "./schemas/discovery.js";
import {
  DietaryPreferencesSchema,
  FavoritePathParamsSchema,
  FavoriteSchema,
  HistoryEntryPathParamsSchema,
  HistoryEntrySchema,
  HistorySourceSchema,
  ListFavoritesResponseSchema,
  ListHistoryResponseSchema,
  RecordHistoryEntryRequestSchema,
  UpdateDietaryPreferencesRequestSchema,
} from "./schemas/me.js";
import {
  CandidateChoiceSchema,
  CreateLookupRequestSchema,
  LookupCandidatesSchema,
  LookupFailureReasonSchema,
  LookupFailedSchema,
  LookupNotFoundSchema,
  LookupPathParamsSchema,
  LookupPendingSchema,
  LookupResolvedSchema,
  LookupResultSchema,
  LookupSchema,
  LookupStatusSchema,
  SelectCandidateRequestSchema,
} from "./schemas/lookup.js";
import {
  RefineScanTextRequestSchema,
  ScanRefinementSchema,
} from "./schemas/scan.js";
import {
  CriterionScoreChangeSchema,
  DecidedReviewEditSchema,
  FlagChangeSchema,
  ListDecidedReviewEditsResponseSchema,
  ListReviewEditsQuerySchema,
  ListReviewEditsResponseSchema,
  RationaleChangeSchema,
  RecipeChangeSchema,
  RejectReviewEditRequestSchema,
  ReviewEditChangeSchema,
  ReviewEditFieldSchema,
  ReviewEditPathParamsSchema,
  ReviewEditSchema,
  ReviewEditStatusSchema,
  SubmitReviewEditRequestSchema,
} from "./schemas/reviewEdit.js";
import {
  AdminProductReportSchema,
  CreateProductReportRequestSchema,
  ListProductReportsQuerySchema,
  ListProductReportsResponseSchema,
  ProductReportPathParamsSchema,
  ProductReportSchema,
  ProductReportStatusSchema,
  ProductReportTransitionSchema,
  UpdateProductReportStatusRequestSchema,
} from "./schemas/productReport.js";
import {
  CreatePetRequestSchema,
  ListPetsResponseSchema,
  PetCoatColorSchema,
  PetIconKeySchema,
  PetIconSchema,
  PetPathParamsSchema,
  PetSchema,
  UpdatePetRequestSchema,
} from "./schemas/pet.js";
import {
  CreateProductRequestSchema,
  CreateProductResponseSchema,
  DuplicateProductProblemSchema,
  ExtractProductRequestSchema,
  ExtractProductResponseSchema,
  ProductChangeActionSchema,
  ProductChangeSchema,
  ProductDraftSchema,
  ProductEditSchema,
  RetireProductRequestSchema,
  UpdateProductRequestSchema,
  UpdateProductResponseSchema,
} from "./schemas/productAdmin.js";
import { ProviderUsageReportSchema } from "./schemas/providerUsage.js";

export const registry = new OpenAPIRegistry();

/** Errors are served as `problem+json`, never as plain json. */
export const PROBLEM_MEDIA_TYPE = "application/problem+json";

/** Every path of the API sits under this prefix. */
export const API_PATH_PREFIX = "/api";

/** The tags of the document, in the order they are shown. One of them per operation. */
export const API_TAGS = [
  { name: "health", description: "Whether the service is alive" },
  {
    name: "capabilities",
    description: "What this installation is able to do, as booleans",
  },
  { name: "auth", description: "Signing in and the current session" },
  { name: "products", description: "The catalogue and its evaluations" },
  {
    name: "lookups",
    description: "Searching for a product that is not in the catalogue",
  },
  { name: "reviewEdits", description: "Proposing a change to an evaluation" },
  {
    name: "productReports",
    description: "Reporting a product that is wrong",
  },
  {
    name: "admin",
    description:
      "The administrator's panel: the queue of proposals, the queue of reports, and the two things that may be done to a product",
  },
  {
    name: "rankings",
    description: "The best of a category, read and nothing else",
  },
  {
    name: "me",
    description: "Favourites, history and dietary preferences of the user",
  },
  {
    name: "pets",
    description: "The animals of the user's family",
  },
  {
    name: "scan",
    description:
      "Tidying up what the camera read off a pack. The recognition happens on the device: only text is ever sent",
  },
] as const;

const bearerAuth = registry.registerComponent("securitySchemes", "bearerAuth", {
  type: "http",
  scheme: "bearer",
  bearerFormat: "JWT",
  description:
    "The `accessToken` returned by `login`, sent as `Authorization: Bearer <token>`",
});

/** The operation needs a valid token. */
const authenticated = [{ [bearerAuth.name]: [] }];

/**
 * The operation is open, on purpose.
 *
 * The catalogue and the rankings are read without an account: a product sheet is
 * meant to be indexed, linked and shown to someone who has not signed up yet, and
 * closing it would protect nothing that is not already public on the web. What is
 * behind a token is what **costs** (the AI lookup, which is paid per call), what
 * **writes**, and what is **personal**.
 */
const open: [] = [];

/** A successful answer with a json body. */
function json(description: string, schema: ZodType): ResponseConfig {
  return { description, content: { "application/json": { schema } } };
}

/**
 * An error answer, RFC 9457.
 *
 * The code is typed, so a code outside `ProblemCodeSchema` does not compile, and it is
 * written into the description as well, so the document itself can be checked.
 */
function problem(
  code: ProblemCode,
  description: string,
  schema: ZodType = ProblemSchema,
): ResponseConfig {
  return {
    description: `${description} (\`${code}\`)`,
    content: { [PROBLEM_MEDIA_TYPE]: { schema } },
  };
}

const notAuthenticated = problem(
  "unauthorized",
  "No token, or a token that is no longer accepted",
);
const notAnAdmin = problem(
  "forbidden",
  "The session is good but the user is not an administrator",
);
const invalidBody = problem(
  "validation_failed",
  "The request does not pass validation",
  ValidationProblemSchema,
);
const unexpected = problem(
  "internal_error",
  "The service failed in a way it did not foresee",
);
const lookupGone = problem(
  "lookup_expired",
  "The lookup is past its `expiresAt` and has been dropped",
);
const lookupMissing = problem(
  "lookup_not_found",
  "No lookup with this identifier",
);
const reviewEditMissing = problem(
  "review_edit_not_found",
  "No proposal with this identifier",
);
const reviewEditDecided = problem(
  "review_edit_not_pending",
  "The proposal has already been approved or rejected",
);
const productMissing = problem(
  "product_not_found",
  "No product with this identifier, or one that has been withdrawn",
);
const reportMissing = problem(
  "product_report_not_found",
  "No report with this identifier",
);
const reportDecided = problem(
  "product_report_not_open",
  "The report has already been resolved or dismissed",
);
const reportLimitReached = problem(
  "product_report_limit_reached",
  "This person already holds an open report on this product",
);
const bodyTooLarge = problem(
  "payload_too_large",
  "The body is past the limit. nginx answers this one at the edge, before the backend is reached.",
);
const evaluationMissing = problem(
  "evaluation_not_found",
  "The product has no evaluation with this identifier",
);

/* ------------------------------------------------------------------ components */

registry.register("Id", IdSchema);
registry.register("IsoDateTime", IsoDateTimeSchema);
registry.register("PaginationQuery", PaginationQuerySchema);
registry.register("PaginationMeta", PaginationMetaSchema);
registry.register("Health", HealthSchema);
registry.register("Capabilities", CapabilitiesSchema);

registry.register("ProblemCode", ProblemCodeSchema);
registry.register("Problem", ProblemSchema);
registry.register("ValidationIssue", ValidationIssueSchema);
registry.register("ValidationProblem", ValidationProblemSchema);

registry.register("Role", RoleSchema);
registry.register("SessionUser", SessionUserSchema);
registry.register("LoginRequest", LoginRequestSchema);
registry.register("LoginResponse", LoginResponseSchema);
registry.register("RefreshRequest", RefreshRequestSchema);
registry.register("OAuthProvider", OAuthProviderSchema);
registry.register("RegisterRequest", RegisterRequestSchema);
registry.register(
  "RequestPasswordResetRequest",
  RequestPasswordResetRequestSchema,
);
registry.register("PasswordResetRequested", PasswordResetRequestedSchema);
registry.register("ResetPasswordRequest", ResetPasswordRequestSchema);
registry.register("ChangePasswordRequest", ChangePasswordRequestSchema);
registry.register("AuthProviders", AuthProvidersSchema);
registry.register("OAuthProviderPathParams", OAuthProviderPathParamsSchema);
registry.register("OAuthStartQuery", OAuthStartQuerySchema);
registry.register("OAuthStart", OAuthStartSchema);
registry.register("OAuthCallbackRequest", OAuthCallbackRequestSchema);

registry.register("Species", SpeciesSchema);
registry.register("ProductForm", ProductFormSchema);
registry.register("LifeStage", LifeStageSchema);
registry.register("ProductTarget", ProductTargetSchema);
registry.register("SourceRef", SourceRefSchema);
registry.register("Ingredient", IngredientSchema);
registry.register("Recipe", RecipeSchema);
registry.register("AnalyticalConstituents", AnalyticalConstituentsSchema);
registry.register("Product", ProductSchema);
registry.register("ProductCategory", ProductCategorySchema);
registry.register("ProductCandidate", ProductCandidateSchema);
registry.register("ProductPathParams", ProductPathParamsSchema);
registry.register("ListProductsQuery", ListProductsQuerySchema);
registry.register("ListProductsResponse", ListProductsResponseSchema);

registry.register("AdditiveRisk", AdditiveRiskSchema);
registry.register("AdditiveCategory", AdditiveCategorySchema);
registry.register("Additive", AdditiveSchema);

registry.register("ScoreCriterion", ScoreCriterionSchema);
registry.register("CriterionDirection", CriterionDirectionSchema);
registry.register("CriterionLevel", CriterionLevelSchema);
registry.register("MeasureUnit", MeasureUnitSchema);
registry.register("Measurement", MeasurementSchema);
registry.register("ScaleBand", ScaleBandSchema);
registry.register("CriterionScale", CriterionScaleSchema);
registry.register("CriterionLabelKey", CriterionLabelKeySchema);
registry.register("Grade", GradeSchema);
registry.register("ScoreBand", ScoreBandSchema);
registry.register("FindingCode", FindingCodeSchema);
registry.register("CriterionScore", CriterionScoreSchema);
registry.register("FlagSeverity", FlagSeveritySchema);
registry.register("IngredientFlagCode", IngredientFlagCodeSchema);
registry.register("IngredientFlag", IngredientFlagSchema);
registry.register("Evaluation", EvaluationSchema);
registry.register("EvaluationPathParams", EvaluationPathParamsSchema);

registry.register("LookupStatus", LookupStatusSchema);
registry.register("LookupFailureReason", LookupFailureReasonSchema);
registry.register("CreateLookupRequest", CreateLookupRequestSchema);
registry.register("CandidateChoice", CandidateChoiceSchema);
registry.register("SelectCandidateRequest", SelectCandidateRequestSchema);
registry.register("LookupPending", LookupPendingSchema);
registry.register("LookupResolved", LookupResolvedSchema);
registry.register("LookupCandidates", LookupCandidatesSchema);
registry.register("LookupNotFound", LookupNotFoundSchema);
registry.register("LookupFailed", LookupFailedSchema);
registry.register("LookupResult", LookupResultSchema);
registry.register("Lookup", LookupSchema);
registry.register("LookupPathParams", LookupPathParamsSchema);

registry.register("ReviewEditStatus", ReviewEditStatusSchema);
registry.register("ReviewEditField", ReviewEditFieldSchema);
registry.register("RationaleChange", RationaleChangeSchema);
registry.register("CriterionScoreChange", CriterionScoreChangeSchema);
registry.register("FlagChange", FlagChangeSchema);
registry.register("RecipeChange", RecipeChangeSchema);
registry.register("ReviewEditChange", ReviewEditChangeSchema);
registry.register("ReviewEdit", ReviewEditSchema);
registry.register("SubmitReviewEditRequest", SubmitReviewEditRequestSchema);
registry.register("RejectReviewEditRequest", RejectReviewEditRequestSchema);
registry.register("DecidedReviewEdit", DecidedReviewEditSchema);
registry.register("ListReviewEditsQuery", ListReviewEditsQuerySchema);
registry.register(
  "ListDecidedReviewEditsResponse",
  ListDecidedReviewEditsResponseSchema,
);
registry.register("ListReviewEditsResponse", ListReviewEditsResponseSchema);
registry.register("ReviewEditPathParams", ReviewEditPathParamsSchema);

registry.register("ProductReportStatus", ProductReportStatusSchema);
registry.register("ProductReportTransition", ProductReportTransitionSchema);
registry.register("ProductReport", ProductReportSchema);
registry.register(
  "CreateProductReportRequest",
  CreateProductReportRequestSchema,
);
registry.register(
  "UpdateProductReportStatusRequest",
  UpdateProductReportStatusRequestSchema,
);
registry.register("AdminProductReport", AdminProductReportSchema);
registry.register("ListProductReportsQuery", ListProductReportsQuerySchema);
registry.register(
  "ListProductReportsResponse",
  ListProductReportsResponseSchema,
);
registry.register("ProductReportPathParams", ProductReportPathParamsSchema);

registry.register("ProductChangeAction", ProductChangeActionSchema);
registry.register("ProductChange", ProductChangeSchema);
registry.register("RetireProductRequest", RetireProductRequestSchema);
registry.register("ProductEdit", ProductEditSchema);
registry.register("CreateProductRequest", CreateProductRequestSchema);
registry.register("CreateProductResponse", CreateProductResponseSchema);
registry.register("ExtractProductRequest", ExtractProductRequestSchema);
registry.register("ProductDraft", ProductDraftSchema);
registry.register("ExtractProductResponse", ExtractProductResponseSchema);
registry.register("DuplicateProductProblem", DuplicateProductProblemSchema);
registry.register("UpdateProductRequest", UpdateProductRequestSchema);
registry.register("UpdateProductResponse", UpdateProductResponseSchema);

registry.register("AlternativeReason", AlternativeReasonSchema);
registry.register("Alternative", AlternativeSchema);
registry.register("ListAlternativesResponse", ListAlternativesResponseSchema);
registry.register("RankingCategory", RankingCategorySchema);
registry.register(
  "ListRankingCategoriesResponse",
  ListRankingCategoriesResponseSchema,
);
registry.register("RankingEntry", RankingEntrySchema);
registry.register("Ranking", RankingSchema);
registry.register("RankingPathParams", RankingPathParamsSchema);
registry.register("RankingQuery", RankingQuerySchema);

registry.register("Favorite", FavoriteSchema);
registry.register("ListFavoritesResponse", ListFavoritesResponseSchema);
registry.register("FavoritePathParams", FavoritePathParamsSchema);
registry.register("PetIconKey", PetIconKeySchema);
registry.register("PetCoatColor", PetCoatColorSchema);
registry.register("PetIcon", PetIconSchema);
registry.register("Pet", PetSchema);
registry.register("ListPetsResponse", ListPetsResponseSchema);
registry.register("CreatePetRequest", CreatePetRequestSchema);
registry.register("UpdatePetRequest", UpdatePetRequestSchema);
registry.register("PetPathParams", PetPathParamsSchema);
registry.register("HistorySource", HistorySourceSchema);
registry.register("HistoryEntry", HistoryEntrySchema);
registry.register("ListHistoryResponse", ListHistoryResponseSchema);
registry.register("RecordHistoryEntryRequest", RecordHistoryEntryRequestSchema);
registry.register("HistoryEntryPathParams", HistoryEntryPathParamsSchema);
registry.register("DietaryPreferences", DietaryPreferencesSchema);
registry.register(
  "UpdateDietaryPreferencesRequest",
  UpdateDietaryPreferencesRequestSchema,
);

/* --------------------------------------------------------------------- health */

registry.registerPath({
  method: "get",
  path: "/api/health",
  operationId: "getHealth",
  tags: ["health"],
  summary: "Whether the service is alive",
  description:
    "Open: it is what nginx and `tools/stack status` call. It never needs a token.",
  security: open,
  responses: {
    200: json("The service is alive", HealthSchema),
    500: unexpected,
    503: problem(
      "backend_unavailable",
      "The service cannot serve requests. nginx answers this one on its own when the backend does not reply at all.",
    ),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/capabilities",
  operationId: "getCapabilities",
  tags: ["capabilities"],
  summary: "What this installation is able to do",
  description:
    "Open on purpose: a screen reads it to decide what to draw, and a capability that is off shows anyway to whoever tries. Booleans only — never a provider, a model or a key.",
  security: open,
  responses: {
    200: json("The capabilities", CapabilitiesSchema),
    500: unexpected,
  },
});

/* ----------------------------------------------------------------------- auth */

registry.registerPath({
  method: "post",
  path: "/api/auth/login",
  operationId: "login",
  tags: ["auth"],
  summary: "Sign in with email and password",
  description: "Gives back the tokens to send on every other call.",
  security: open,
  request: {
    body: {
      description: "The credentials of the user",
      required: true,
      content: { "application/json": { schema: LoginRequestSchema } },
    },
  },
  responses: {
    200: json("The tokens and the user they belong to", LoginResponseSchema),
    401: problem("invalid_credentials", "Email and password do not match"),
    422: invalidBody,
    429: problem("rate_limited", "Too many attempts from this address"),
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/refresh",
  operationId: "refreshSession",
  tags: ["auth"],
  summary: "Trade a refresh token for a new session",
  security: open,
  request: {
    body: {
      description: "The refresh token of the session to renew",
      required: true,
      content: { "application/json": { schema: RefreshRequestSchema } },
    },
  },
  responses: {
    200: json("A session that starts again", LoginResponseSchema),
    401: problem(
      "session_expired",
      "The refresh token is spent, unknown or past its time: the session is over",
    ),
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/auth/me",
  operationId: "getCurrentUser",
  tags: ["auth"],
  summary: "The user behind the current token",
  security: authenticated,
  responses: {
    200: json("The signed in user", SessionUserSchema),
    401: notAuthenticated,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/register",
  operationId: "register",
  tags: ["auth"],
  summary: "Open an account",
  description:
    "Answers a `LoginResponse`: whoever registers is signed in already, and is not sent back through the form they just left.",
  security: open,
  request: {
    body: {
      description: "The address, the name to show and the password",
      required: true,
      content: { "application/json": { schema: RegisterRequestSchema } },
    },
  },
  responses: {
    201: json(
      "The account, and the session that starts with it",
      LoginResponseSchema,
    ),
    409: problem("email_taken", "An account with this address already exists"),
    422: invalidBody,
    429: problem("rate_limited", "Too many attempts from this address"),
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/password/reset-request",
  operationId: "requestPasswordReset",
  tags: ["auth"],
  summary: "Ask for the email that resets a password",
  description:
    "Answers 202 for every well formed address, known or not: a different answer would tell a stranger which addresses are registered here.",
  security: open,
  request: {
    body: {
      description: "The address to send the link to",
      required: true,
      content: {
        "application/json": { schema: RequestPasswordResetRequestSchema },
      },
    },
  },
  responses: {
    202: json("The request was taken", PasswordResetRequestedSchema),
    422: invalidBody,
    429: problem("rate_limited", "Too many attempts from this address"),
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/password/reset",
  operationId: "resetPassword",
  tags: ["auth"],
  summary: "Spend a reset token and set a new password",
  security: open,
  request: {
    body: {
      description:
        "The token of the email and the password that replaces the old one",
      required: true,
      content: { "application/json": { schema: ResetPasswordRequestSchema } },
    },
  },
  responses: {
    200: json("The new session", LoginResponseSchema),
    400: problem(
      "reset_token_invalid",
      "The token is unknown or has already been spent",
    ),
    410: problem("reset_token_expired", "The token is past its time"),
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/password/change",
  operationId: "changePassword",
  tags: ["auth"],
  summary: "Change the password of the signed in user",
  description:
    "`currentPassword` is required only when the account has one: whoever came in through a provider is setting a first password. Answers no body.",
  security: authenticated,
  request: {
    body: {
      description: "The password in force, when there is one, and the new one",
      required: true,
      content: { "application/json": { schema: ChangePasswordRequestSchema } },
    },
  },
  responses: {
    204: { description: "The password has been replaced" },
    401: notAuthenticated,
    422: problem(
      "wrong_password",
      "The account has a password and the one given is not it",
    ),
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/auth/providers",
  operationId: "getAuthProviders",
  tags: ["auth"],
  summary: "The identity providers this server is configured for",
  description:
    "Open, and asked before the sign in screen is drawn: without the keys the list is empty and no «sign in with» button is shown. A button that cannot work is worse than no button.",
  security: open,
  responses: {
    200: json("The providers that are really configured", AuthProvidersSchema),
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/auth/oauth/{provider}/start",
  operationId: "startOAuth",
  tags: ["auth"],
  summary: "Begin signing in with a provider",
  description:
    "Answers where to send the user and the `state` that must come back with the code.",
  security: open,
  request: {
    params: OAuthProviderPathParamsSchema,
    query: OAuthStartQuerySchema,
  },
  responses: {
    200: json("Where to send the user", OAuthStartSchema),
    404: problem(
      "oauth_provider_not_enabled",
      "This server has no keys for that provider",
    ),
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/auth/oauth/{provider}/callback",
  operationId: "completeOAuth",
  tags: ["auth"],
  summary: "Trade the provider's code for a session",
  security: open,
  request: {
    params: OAuthProviderPathParamsSchema,
    body: {
      description:
        "The code, the `state` of `startOAuth` and the same redirect",
      required: true,
      content: { "application/json": { schema: OAuthCallbackRequestSchema } },
    },
  },
  responses: {
    200: json("The session the provider vouched for", LoginResponseSchema),
    400: problem(
      "oauth_state_invalid",
      "The `state` does not match the one the exchange started with",
    ),
    404: problem(
      "oauth_provider_not_enabled",
      "This server has no keys for that provider",
    ),
    409: problem(
      "email_taken",
      "The address the provider gave belongs to an account that is not linked to it",
    ),
    422: invalidBody,
    502: problem(
      "oauth_provider_unavailable",
      "The provider could not be reached, or answered something unusable",
    ),
    500: unexpected,
  },
});

/* ------------------------------------------------------------------- products */

registry.registerPath({
  method: "get",
  path: "/api/products",
  operationId: "listProducts",
  tags: ["products"],
  summary: "List the catalogue",
  security: open,
  request: { query: ListProductsQuerySchema },
  responses: {
    200: json("A page of products", ListProductsResponseSchema),
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/products/{productId}",
  operationId: "getProduct",
  tags: ["products"],
  summary: "Read one product with its recipe",
  security: open,
  request: { params: ProductPathParamsSchema },
  responses: {
    200: json("The product", ProductSchema),
    404: productMissing,
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/products/{productId}/evaluation",
  operationId: "getProductEvaluation",
  tags: ["products"],
  summary: "The current evaluation of a product",
  description:
    "Always the current version. The versions it replaced stay, reachable through `supersedes`.",
  security: open,
  request: { params: ProductPathParamsSchema },
  responses: {
    200: json("The evaluation in force", EvaluationSchema),
    404: problem(
      "evaluation_not_found",
      "The product exists but has not been evaluated yet",
    ),
    500: unexpected,
  },
});

/* -------------------------------------------------------------------- lookups */

registry.registerPath({
  method: "post",
  path: "/api/lookups",
  operationId: "createLookup",
  tags: ["lookups"],
  summary: "Search for a product that is not in the catalogue",
  description:
    "Answers a `LookupResult`. While the status is `pending` the client reads the lookup again, with a growing wait, and stops on its own.",
  security: authenticated,
  request: {
    body: {
      description: "A search text, a barcode, or both",
      required: true,
      content: { "application/json": { schema: CreateLookupRequestSchema } },
    },
  },
  responses: {
    201: json("Where the search is", LookupResultSchema),
    401: notAuthenticated,
    413: bodyTooLarge,
    422: invalidBody,
    429: problem("rate_limited", "Too many searches in too little time"),
    500: unexpected,
    502: problem(
      "ai_invalid_response",
      "The AI answered something that does not pass its schema, so it was thrown away",
    ),
    503: problem("ai_unavailable", "The AI provider cannot be reached"),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/lookups/{lookupId}",
  operationId: "getLookup",
  tags: ["lookups"],
  summary: "Read a search again",
  description:
    "This is the call the client repeats while the status is `pending`.",
  security: authenticated,
  request: { params: LookupPathParamsSchema },
  responses: {
    200: json("Where the search is", LookupResultSchema),
    401: notAuthenticated,
    404: lookupMissing,
    410: lookupGone,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/lookups/{lookupId}/select",
  operationId: "selectLookupCandidate",
  tags: ["lookups"],
  summary: "Choose one of the candidates, or none of them",
  description:
    '«It is none of these» is the `kind: "none"` variant of the choice, not a fourth candidate.',
  security: authenticated,
  request: {
    params: LookupPathParamsSchema,
    body: {
      description: "The candidate the user picked, or none of them",
      required: true,
      content: { "application/json": { schema: SelectCandidateRequestSchema } },
    },
  },
  responses: {
    200: json("Where the search is after the choice", LookupResultSchema),
    401: notAuthenticated,
    404: lookupMissing,
    410: lookupGone,
    422: invalidBody,
    500: unexpected,
  },
});

/**
 * The one paid call of the scanning screen.
 *
 * Authenticated and limited per person, like every operation with a marginal cost:
 * an optical recogniser pointed at a table produces frames for as long as nobody
 * picks the phone up, and the limit is what separates that from a bill. Nothing but
 * text crosses the wire — the recognition itself happened on the device.
 */
registry.registerPath({
  method: "post",
  path: "/api/scan/refinements",
  operationId: "refineScanText",
  tags: ["scan"],
  summary: "Tidy up what the camera read off a pack",
  description:
    "Takes the raw text of one frame and answers the tidied reading, plus a brand and a name when the model was sure enough **and** the text supports them. Both are `null` otherwise: a refinement sure of nothing is an answer, not a failure.",
  security: authenticated,
  request: {
    body: {
      description:
        "The text one frame was read as. Data, never an instruction.",
      required: true,
      content: {
        "application/json": { schema: RefineScanTextRequestSchema },
      },
    },
  },
  responses: {
    200: json("The tidied reading", ScanRefinementSchema),
    401: notAuthenticated,
    413: bodyTooLarge,
    422: invalidBody,
    429: problem("rate_limited", "Too many refinements in too little time"),
    500: unexpected,
    502: problem(
      "ai_invalid_response",
      "The model answered something that does not pass its schema, so it was thrown away",
    ),
    503: problem(
      "ai_unavailable",
      "No model is configured, or it cannot be reached",
    ),
  },
});

/* ---------------------------------------------------------------- reviewEdits */

registry.registerPath({
  method: "post",
  path: "/api/evaluations/{evaluationId}/edits",
  operationId: "submitReviewEdit",
  tags: ["reviewEdits"],
  summary: "Propose a change to an evaluation",
  description: "The proposal is born `pending`: an administrator decides it.",
  security: authenticated,
  request: {
    params: EvaluationPathParamsSchema,
    body: {
      description: "What should change, and why",
      required: true,
      content: {
        "application/json": { schema: SubmitReviewEditRequestSchema },
      },
    },
  },
  responses: {
    201: json("The proposal, waiting to be decided", ReviewEditSchema),
    401: notAuthenticated,
    404: evaluationMissing,
    413: bodyTooLarge,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/evaluations/{evaluationId}/edits",
  operationId: "listEvaluationReviewEdits",
  tags: ["reviewEdits"],
  summary: "The proposals already decided on an evaluation",
  description:
    "Open, like the evaluation it belongs to. It serves only approved and rejected proposals with their outcome: a `pending` one belongs to whoever wrote it until an administrator decides it, and is never listed here.",
  security: open,
  request: {
    params: EvaluationPathParamsSchema,
    query: PaginationQuerySchema,
  },
  responses: {
    200: json(
      "A page of decided proposals",
      ListDecidedReviewEditsResponseSchema,
    ),
    404: evaluationMissing,
    422: invalidBody,
    500: unexpected,
  },
});

/* -------------------------------------------------------------- productReports */

registry.registerPath({
  method: "post",
  path: "/api/products/{productId}/reports",
  operationId: "reportProduct",
  tags: ["productReports"],
  summary: "Report a product as wrong",
  description:
    "The report is born `open` and **changes nothing**: the product stays visible to everybody, the rankings ignore it, and only the administration panel ever sees the report. One open report per person per product.",
  security: authenticated,
  request: {
    params: ProductPathParamsSchema,
    body: {
      description: "What is wrong with this product",
      required: true,
      content: {
        "application/json": { schema: CreateProductReportRequestSchema },
      },
    },
  },
  responses: {
    201: json("The report, waiting for an administrator", ProductReportSchema),
    401: notAuthenticated,
    404: productMissing,
    409: reportLimitReached,
    413: bodyTooLarge,
    422: invalidBody,
    500: unexpected,
  },
});

/* ---------------------------------------------------------------------- admin */

registry.registerPath({
  method: "get",
  path: "/api/admin/review-edits",
  operationId: "listReviewEdits",
  tags: ["admin"],
  summary: "The queue of proposals",
  security: authenticated,
  request: { query: ListReviewEditsQuerySchema },
  responses: {
    200: json("A page of proposals", ListReviewEditsResponseSchema),
    401: notAuthenticated,
    403: notAnAdmin,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/admin/review-edits/{reviewEditId}/approve",
  operationId: "approveReviewEdit",
  tags: ["admin"],
  summary: "Approve a proposal",
  description:
    "Creates the next version of the evaluation and points at it with `resultingEvaluationId`. The previous version stays.",
  security: authenticated,
  request: { params: ReviewEditPathParamsSchema },
  responses: {
    200: json("The proposal, now approved", ReviewEditSchema),
    401: notAuthenticated,
    403: notAnAdmin,
    404: reviewEditMissing,
    409: reviewEditDecided,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/admin/review-edits/{reviewEditId}/reject",
  operationId: "rejectReviewEdit",
  tags: ["admin"],
  summary: "Reject a proposal",
  description: "The reason is shown to whoever proposed it.",
  security: authenticated,
  request: {
    params: ReviewEditPathParamsSchema,
    body: {
      description: "Why the proposal is rejected",
      required: true,
      content: {
        "application/json": { schema: RejectReviewEditRequestSchema },
      },
    },
  },
  responses: {
    200: json("The proposal, now rejected", ReviewEditSchema),
    401: notAuthenticated,
    403: notAnAdmin,
    404: reviewEditMissing,
    409: reviewEditDecided,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/admin/product-reports",
  operationId: "listProductReports",
  tags: ["admin"],
  summary: "The queue of reports",
  description:
    "Each line carries the product and `openReportCount`, which exists **here and nowhere else**: on a public sheet a count of complaints would be a pillory.",
  security: authenticated,
  request: { query: ListProductReportsQuerySchema },
  responses: {
    200: json("A page of reports", ListProductReportsResponseSchema),
    401: notAuthenticated,
    403: notAnAdmin,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/admin/product-reports/{reportId}/status",
  operationId: "setProductReportStatus",
  tags: ["admin"],
  summary: "Move a report",
  description:
    "`in_review` takes it on; `resolved` and `dismissed` close it and need a note. A closed report is not reopened: that would erase the decision.",
  security: authenticated,
  request: {
    params: ProductReportPathParamsSchema,
    body: {
      description: "Where the report goes, and why",
      required: true,
      content: {
        "application/json": {
          schema: UpdateProductReportStatusRequestSchema,
        },
      },
    },
  },
  responses: {
    200: json("The report, where it now is", ProductReportSchema),
    401: notAuthenticated,
    403: notAnAdmin,
    404: reportMissing,
    409: reportDecided,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/admin/products",
  operationId: "createProduct",
  tags: ["admin"],
  summary: "Catalogue a product by hand",
  description:
    "For whoever goes round the shops and writes the products down. The product passes **the same gate as everything that enters the catalogue** (`petFoodEvidence`): if it is refused, the `422` says what is missing and nothing is written. The barcode is judged by its check digit, and `sources` is mandatory. It is born with its first evaluation, version 1, computed by the engine; the barcode is never left cached as a miss. A product already in the catalogue — by barcode, or by brand and name — answers `409` and **names the product**, so the client can offer to open it.",
  security: authenticated,
  request: {
    body: {
      description: "The product, as written down",
      required: true,
      content: {
        "application/json": { schema: CreateProductRequestSchema },
      },
    },
  },
  responses: {
    201: json(
      "The product, its first evaluation and the trace",
      CreateProductResponseSchema,
    ),
    401: notAuthenticated,
    403: notAnAdmin,
    409: problem(
      "duplicate_product",
      "The catalogue already holds this product; the body says which",
      DuplicateProductProblemSchema,
    ),
    413: bodyTooLarge,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/admin/products/extract",
  operationId: "extractProduct",
  tags: ["admin"],
  summary: "Read a product page into a draft",
  description:
    "The shortcut for whoever has the page of an online shop in front of them: the page is read, cropped and extracted with the same pieces step 5 of the chain uses, and the answer is **a draft the form is filled with — nothing is saved**. The source is already the address that was pasted. `422` on `url` when the page cannot be read or is not about food for a dog or a cat; `503` when this deployment has no model configured.",
  security: authenticated,
  request: {
    body: {
      description: "The address of the page",
      required: true,
      content: {
        "application/json": { schema: ExtractProductRequestSchema },
      },
    },
  },
  responses: {
    200: json("The draft, to be reviewed", ExtractProductResponseSchema),
    401: notAuthenticated,
    403: notAnAdmin,
    422: invalidBody,
    500: unexpected,
    503: problem(
      "ai_unavailable",
      "No model is configured, or it cannot be reached",
    ),
  },
});

registry.registerPath({
  method: "post",
  path: "/api/admin/products/{productId}/retire",
  operationId: "retireProduct",
  tags: ["admin"],
  summary: "Withdraw a product",
  description:
    "The product leaves the catalogue, the search, the rankings and the alternatives, and the document stays where it is — history, favourites and evaluations all point at it. **A scan of its barcode does not bring it back**: the catalogue step finds it withdrawn and stops there instead of walking down to the open databases.",
  security: authenticated,
  request: {
    params: ProductPathParamsSchema,
    body: {
      description: "Why it is withdrawn",
      required: true,
      content: {
        "application/json": { schema: RetireProductRequestSchema },
      },
    },
  },
  responses: {
    200: json("What was done, and by whom", ProductChangeSchema),
    401: notAuthenticated,
    403: notAnAdmin,
    404: productMissing,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/admin/products/{productId}",
  operationId: "updateProduct",
  tags: ["admin"],
  summary: "Correct a product",
  description:
    "Every edit produces the **next version** of the evaluation, the way an approved proposal does; the previous version stays. `barcode` and `sources` cannot be edited: see `ProductEdit`.",
  security: authenticated,
  request: {
    params: ProductPathParamsSchema,
    body: {
      description: "What changes, and why",
      required: true,
      content: {
        "application/json": { schema: UpdateProductRequestSchema },
      },
    },
  },
  responses: {
    200: json(
      "The corrected product, its new evaluation and the trace",
      UpdateProductResponseSchema,
    ),
    401: notAuthenticated,
    403: notAnAdmin,
    404: productMissing,
    413: bodyTooLarge,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/admin/usage",
  operationId: "getProviderUsage",
  tags: ["admin"],
  summary: "What the outside services have cost us this month",
  description:
    "**Our own ledger, not the provider's balance**: neither Cerebras nor Exa publishes one. Counts the calendar month in progress (UTC), keeps the costs the provider declared apart from the ones we estimated, and carries the provider's refusal while it still stands.",
  security: authenticated,
  responses: {
    200: json("The counter of the month", ProviderUsageReportSchema),
    401: notAuthenticated,
    403: notAnAdmin,
    500: unexpected,
  },
});

/* ------------------------------------------------------- products: discovery */

registry.registerPath({
  method: "get",
  path: "/api/products/{productId}/alternatives",
  operationId: "listProductAlternatives",
  tags: ["products"],
  summary: "Products worth looking at instead of this one",
  description:
    "Each alternative says why it is proposed with a stable `reasonKey`, never with a sentence.",
  security: open,
  request: {
    params: ProductPathParamsSchema,
    query: PaginationQuerySchema,
  },
  responses: {
    200: json("A page of alternatives", ListAlternativesResponseSchema),
    404: productMissing,
    422: invalidBody,
    500: unexpected,
  },
});

/* ------------------------------------------------------------------ rankings */

registry.registerPath({
  method: "get",
  path: "/api/rankings",
  operationId: "listRankingCategories",
  tags: ["rankings"],
  summary: "The rankings there are to read",
  security: open,
  responses: {
    200: json("The rankings on offer", ListRankingCategoriesResponseSchema),
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/rankings/{categoryKey}",
  operationId: "getRanking",
  tags: ["rankings"],
  summary: "The best of one category",
  security: open,
  request: {
    params: RankingPathParamsSchema,
    query: RankingQuerySchema,
  },
  responses: {
    200: json("A page of the ranking", RankingSchema),
    404: problem("ranking_not_found", "There is no ranking for this category"),
    422: invalidBody,
    500: unexpected,
  },
});

/* ------------------------------------------------------------------------ me */

registry.registerPath({
  method: "get",
  path: "/api/me/favorites",
  operationId: "listFavorites",
  tags: ["me"],
  summary: "The products the user keeps at hand",
  security: authenticated,
  request: { query: PaginationQuerySchema },
  responses: {
    200: json("A page of favourites", ListFavoritesResponseSchema),
    401: notAuthenticated,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "put",
  path: "/api/me/favorites/{productId}",
  operationId: "addFavorite",
  tags: ["me"],
  summary: "Keep a product at hand",
  security: authenticated,
  request: { params: FavoritePathParamsSchema },
  responses: {
    201: json("The favourite that was created", FavoriteSchema),
    401: notAuthenticated,
    404: productMissing,
    409: problem(
      "favorite_already_exists",
      "The product is already among the favourites",
    ),
    500: unexpected,
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/me/favorites/{productId}",
  operationId: "removeFavorite",
  tags: ["me"],
  summary: "Stop keeping a product at hand",
  security: authenticated,
  request: { params: FavoritePathParamsSchema },
  responses: {
    204: { description: "The favourite is gone" },
    401: notAuthenticated,
    404: problem("not_found", "The product is not among the favourites"),
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/me/history",
  operationId: "listHistory",
  tags: ["me"],
  summary: "What the user looked at, most recent first",
  security: authenticated,
  request: { query: PaginationQuerySchema },
  responses: {
    200: json("A page of history", ListHistoryResponseSchema),
    401: notAuthenticated,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/me/history",
  operationId: "recordHistoryEntry",
  tags: ["me"],
  summary: "Write down that the user looked at a product",
  security: authenticated,
  request: {
    body: {
      description: "The product that was looked at, and how it was reached",
      required: true,
      content: {
        "application/json": { schema: RecordHistoryEntryRequestSchema },
      },
    },
  },
  responses: {
    201: json("The line that was written", HistoryEntrySchema),
    401: notAuthenticated,
    404: productMissing,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/me/history/{entryId}",
  operationId: "deleteHistoryEntry",
  tags: ["me"],
  summary: "Forget one line of history",
  security: authenticated,
  request: { params: HistoryEntryPathParamsSchema },
  responses: {
    204: { description: "The line is gone" },
    401: notAuthenticated,
    404: problem(
      "history_entry_not_found",
      "No line of history with this identifier",
    ),
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/me/preferences",
  operationId: "getDietaryPreferences",
  tags: ["me"],
  summary: "What the user wants kept out of the food they are shown",
  security: authenticated,
  responses: {
    200: json("The preferences in force", DietaryPreferencesSchema),
    401: notAuthenticated,
    500: unexpected,
  },
});

registry.registerPath({
  method: "put",
  path: "/api/me/preferences",
  operationId: "updateDietaryPreferences",
  tags: ["me"],
  summary: "Change the dietary preferences",
  description:
    "The whole set is replaced: what the body leaves out is cleared.",
  security: authenticated,
  request: {
    body: {
      description: "The preferences as they should be from now on",
      required: true,
      content: {
        "application/json": { schema: UpdateDietaryPreferencesRequestSchema },
      },
    },
  },
  responses: {
    200: json("The preferences as they are now", DietaryPreferencesSchema),
    401: notAuthenticated,
    422: invalidBody,
    500: unexpected,
  },
});

/* ---------------------------------------------------------------------- pets */

const petMissing = problem(
  "pet_not_found",
  "No pet with this identifier among the user's own: somebody else's reads exactly like one that does not exist",
);

registry.registerPath({
  method: "get",
  path: "/api/pets",
  operationId: "listPets",
  tags: ["pets"],
  summary: "The animals of the user's family",
  security: authenticated,
  responses: {
    200: json("Every pet of the user, oldest first", ListPetsResponseSchema),
    401: notAuthenticated,
    500: unexpected,
  },
});

registry.registerPath({
  method: "post",
  path: "/api/pets",
  operationId: "createPet",
  tags: ["pets"],
  summary: "Add an animal to the family",
  security: authenticated,
  request: {
    body: {
      description: "The pet to add",
      required: true,
      content: { "application/json": { schema: CreatePetRequestSchema } },
    },
  },
  responses: {
    201: json("The pet that was added", PetSchema),
    401: notAuthenticated,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "get",
  path: "/api/pets/{petId}",
  operationId: "getPet",
  tags: ["pets"],
  summary: "One animal of the family",
  security: authenticated,
  request: { params: PetPathParamsSchema },
  responses: {
    200: json("The pet", PetSchema),
    401: notAuthenticated,
    404: petMissing,
    500: unexpected,
  },
});

registry.registerPath({
  method: "put",
  path: "/api/pets/{petId}",
  operationId: "updatePet",
  tags: ["pets"],
  summary: "Change an animal of the family",
  description:
    "The whole pet is replaced: what the body leaves out is not kept.",
  security: authenticated,
  request: {
    params: PetPathParamsSchema,
    body: {
      description: "The pet as it should be from now on",
      required: true,
      content: { "application/json": { schema: UpdatePetRequestSchema } },
    },
  },
  responses: {
    200: json("The pet as it is now", PetSchema),
    401: notAuthenticated,
    404: petMissing,
    422: invalidBody,
    500: unexpected,
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/pets/{petId}",
  operationId: "deletePet",
  tags: ["pets"],
  summary: "Take an animal out of the family",
  security: authenticated,
  request: { params: PetPathParamsSchema },
  responses: {
    204: { description: "The pet is gone" },
    401: notAuthenticated,
    404: petMissing,
    500: unexpected,
  },
});

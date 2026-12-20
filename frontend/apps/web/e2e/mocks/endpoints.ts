/**
 * One builder per operation of the contract: the bricks a scenario is made of and a
 * test adds to.
 *
 * Three rules hold everywhere in this file.
 *
 * - **The body is checked against the contract.** Every builder declares the
 *   `responseSchema` of its answer, the very schema the backend validates with, and
 *   `installMocks` refuses a body that does not pass it.
 * - **`buildResponseBody` is called on every request.** A builder that has to answer
 *   differently the second time keeps a counter in its closure — that is the whole
 *   mechanism behind a lookup that goes from `pending` to `resolved`.
 * - **One mock per behaviour.** Where a write changes what a read answers (a
 *   favourite, the admin queue) the mocks that belong together are built by one
 *   function and share one variable, instead of an `if` inside a single mock.
 *
 * `matchUrl` is written from `/api`, and a pattern that has to answer a URL carrying
 * a query ends in `*`.
 */
import {
  AuthProvidersSchema,
  CreateProductResponseSchema,
  DietaryPreferencesSchema,
  DuplicateProductProblemSchema,
  ExtractProductResponseSchema,
  EvaluationSchema,
  FavoriteSchema,
  HistoryEntrySchema,
  ListAlternativesResponseSchema,
  ListFavoritesResponseSchema,
  ListPetsResponseSchema,
  PetSchema,
  ListHistoryResponseSchema,
  ListProductsResponseSchema,
  ListRankingCategoriesResponseSchema,
  ListProductReportsResponseSchema,
  ListReviewEditsResponseSchema,
  LoginResponseSchema,
  LookupResultSchema,
  OAuthStartSchema,
  PasswordResetRequestedSchema,
  ProductChangeSchema,
  ProductReportSchema,
  CapabilitiesSchema,
  type Capabilities,
  ProviderUsageReportSchema,
  type ProviderUsageReport,
  ProductSchema,
  RankingSchema,
  ReviewEditSchema,
  ScanRefinementSchema,
  SessionUserSchema,
  type ScanRefinement,
  UpdateProductResponseSchema,
  type Alternative,
  type DietaryPreferences,
  type Evaluation,
  type Favorite,
  type HistoryEntry,
  type LoginResponse,
  type LookupResult,
  type OAuthProvider,
  type OAuthStart,
  type Pet,
  type AdminProductReport,
  type Problem,
  type Product,
  type ProductChange,
  type ProductReport,
  type RankingCategory,
  type RankingEntry,
  type ReviewEdit,
  type SessionUser,
  type CreateProductResponse,
  type DuplicateProductProblem,
  type ExtractProductResponse,
  type UpdateProductResponse,
} from "@nutrevo/contracts";
import { aPageMeta, aRankingCategory } from "./factories/discovery";
import { anEvaluation } from "./factories/evaluation";
import {
  aFavorite,
  aHistoryEntry,
  emptyDietaryPreferences,
} from "./factories/me";
import { aProblem, ProblemResponseSchema } from "./factories/problem";
import { aPet } from "./factories/pets";
import { aProduct } from "./factories/product";
import { aProviderUsageReport } from "./factories/providerUsage";
import { aReviewEdit } from "./factories/reviewEdit";
import {
  anAdminProductReport,
  aProductReport,
  aResolvedProductReport,
} from "./factories/productReport";
import { anOAuthStart, aSession, aUser } from "./factories/auth";
import {
  PRIORITY,
  type AnyMock,
  type HttpMethod,
  type ResponseSchema,
  type SchemaAwareMock,
} from "./types";

/* ------------------------------------------------------------------ the bricks */

export type MockOptions = {
  priority?: number;
  /** Milliseconds before the answer, to prove a loading state. Never to synchronise. */
  delay?: number;
};

/** A mock that answers the same body every time, checked against its schema. */
function answers<T>(
  method: HttpMethod,
  matchUrl: string,
  responseSchema: ResponseSchema<T>,
  build: () => T,
  status = 200,
  options: MockOptions = {},
): SchemaAwareMock<T> {
  return {
    method,
    matchUrl,
    priority: options.priority ?? PRIORITY.BASE,
    ...(options.delay === undefined ? {} : { delay: options.delay }),
    status: () => Promise.resolve(status),
    buildResponseBody: () => Promise.resolve(build()),
    responseSchema,
  };
}

/**
 * What the installation can do. **Everything on by default**: the world the suite
 * starts from is the one with every door open, and a test about a door that is shut
 * says so, with the one capability it turns off.
 */
export function capabilitiesMock(
  overrides: Partial<Capabilities> = {},
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/capabilities",
    CapabilitiesSchema,
    () => ({
      pageReading: true,
      webSearch: true,
      textRefinement: true,
      ...overrides,
    }),
    200,
    options,
  );
}

/** A mock that answers nothing: the `204` of a deletion. */
function answersNoContent(
  method: HttpMethod,
  matchUrl: string,
  options: MockOptions = {},
): SchemaAwareMock<undefined> {
  return {
    method,
    matchUrl,
    priority: options.priority ?? PRIORITY.BASE,
    ...(options.delay === undefined ? {} : { delay: options.delay }),
    status: () => Promise.resolve(204),
    buildResponseBody: () => Promise.resolve(undefined),
  };
}

/**
 * A mock that walks a list of bodies, one per call, and keeps answering the last one.
 *
 * This is the counter in the closure the skill asks for: `[pending, resolved]` is a
 * search that settles on the second reading.
 */
function answersInTurn<T>(
  method: HttpMethod,
  matchUrl: string,
  responseSchema: ResponseSchema<T>,
  bodies: readonly T[],
  options: MockOptions = {},
): SchemaAwareMock<T> {
  if (bodies.length === 0) {
    throw new Error("A mock that answers in turn needs at least one body.");
  }
  let call = 0;
  return {
    method,
    matchUrl,
    priority: options.priority ?? PRIORITY.BASE,
    ...(options.delay === undefined ? {} : { delay: options.delay }),
    status: () => Promise.resolve(200),
    buildResponseBody: () => {
      const index = Math.min(call, bodies.length - 1);
      call += 1;
      const body = bodies[index];
      if (body === undefined) {
        throw new Error("A mock that answers in turn ran out of bodies.");
      }
      return Promise.resolve(body);
    },
    responseSchema,
  };
}

/**
 * An error, as `application/problem+json`. The status of the answer is the one inside
 * the body, because that is the pair the middleware and its whitelist read.
 */
export function failsWith(
  method: HttpMethod,
  matchUrl: string,
  problem: Problem,
  options: MockOptions = {},
): SchemaAwareMock<Problem> {
  return {
    method,
    matchUrl,
    priority: options.priority ?? PRIORITY.TEST,
    ...(options.delay === undefined ? {} : { delay: options.delay }),
    status: () => Promise.resolve(problem.status),
    buildResponseBody: () => Promise.resolve(problem),
    responseSchema: ProblemResponseSchema,
  };
}

/* -------------------------------------------------------------------- the auth */

export function loginMock(
  session: LoginResponse = aSession(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/auth/login",
    LoginResponseSchema,
    () => session,
    200,
    options,
  );
}

/** Wrong email or password: whitelisted, so the sign in form shows it itself. */
export function loginRefusedMock(options: MockOptions = {}): AnyMock {
  return failsWith(
    "POST",
    "/api/auth/login",
    aProblem({ code: "invalid_credentials", status: 401 }),
    options,
  );
}

export function refreshMock(
  session: LoginResponse = aSession(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/auth/refresh",
    LoginResponseSchema,
    () => session,
    200,
    options,
  );
}

/** The renewal is refused: the session is over, and the middleware ends it. */
export function refreshRefusedMock(options: MockOptions = {}): AnyMock {
  return failsWith(
    "POST",
    "/api/auth/refresh",
    aProblem({ code: "session_expired", status: 401 }),
    options,
  );
}

export function currentUserMock(
  user: SessionUser = aUser(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/auth/me",
    SessionUserSchema,
    () => user,
    200,
    options,
  );
}

/* -------------------------------------------- the way in, and the way back in */

/**
 * The providers this deployment has the keys for.
 *
 * **Two answers matter, and they are two different interfaces**: a list draws the
 * buttons and the separator, an empty list draws neither — a «Accedi con Google»
 * that cannot work is worse than no button at all. So the list is the argument,
 * and `authProvidersMock([])` is a legitimate, complete answer rather than a
 * failure.
 *
 * It belongs to every scenario that can land on a public page: the sign in screen
 * asks for it before it draws itself.
 */
export function authProvidersMock(
  providers: readonly OAuthProvider[] = ["google", "apple"],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/auth/providers",
    AuthProvidersSchema,
    () => ({ providers: [...providers] }),
    200,
    options,
  );
}

/** Opening an account: a whole session, because whoever registers is already in. */
export function registerMock(
  session: LoginResponse = aSession(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/auth/register",
    LoginResponseSchema,
    () => session,
    201,
    { priority: PRIORITY.TEST, ...options },
  );
}

/** The address already has an account: whitelisted, shown under the email field. */
export function registerEmailTakenMock(options: MockOptions = {}): AnyMock {
  return failsWith(
    "POST",
    "/api/auth/register",
    aProblem({ code: "email_taken", status: 409 }),
    options,
  );
}

/**
 * The reset request, and it answers the same `202` to every well formed address.
 *
 * There is deliberately **no «unknown address» variant** of this mock: the server
 * does not have one, and a mock that did would let a screen be written that tells a
 * stranger who is registered here.
 */
export function requestPasswordResetMock(options: MockOptions = {}): AnyMock {
  return answers(
    "POST",
    "/api/auth/password/reset-request",
    PasswordResetRequestedSchema,
    () => ({ ok: true as const }),
    202,
    { priority: PRIORITY.TEST, ...options },
  );
}

/** The token is spent and a new password set: the session starts there and then. */
export function resetPasswordMock(
  session: LoginResponse = aSession(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/auth/password/reset",
    LoginResponseSchema,
    () => session,
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

/** The link is unknown or already spent (400). Whitelisted: the page explains it. */
export function resetPasswordTokenInvalidMock(
  options: MockOptions = {},
): AnyMock {
  return failsWith(
    "POST",
    "/api/auth/password/reset",
    aProblem({ code: "reset_token_invalid", status: 400 }),
    options,
  );
}

/** The link is past its hour (410). A different case, and a different sentence. */
export function resetPasswordTokenExpiredMock(
  options: MockOptions = {},
): AnyMock {
  return failsWith(
    "POST",
    "/api/auth/password/reset",
    aProblem({ code: "reset_token_expired", status: 410 }),
    options,
  );
}

/** The password is replaced. `204`, no body: the screen says the rest itself. */
export function changePasswordMock(options: MockOptions = {}): AnyMock {
  return answersNoContent("POST", "/api/auth/password/change", {
    priority: PRIORITY.TEST,
    ...options,
  });
}

/**
 * Where to send the user, and the `state` that must come back with the code.
 *
 * It takes a **builder**, not a value, because `authorizationUrl` is only known once
 * the test is running: in the suite the «provider» is the application's own callback
 * route on the origin `vite preview` happens to serve.
 */
export function startOAuthMock(
  build: () => OAuthStart = anOAuthStart,
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/auth/oauth/:provider/start*",
    OAuthStartSchema,
    build,
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

/** The code traded for a session. */
export function completeOAuthMock(
  session: LoginResponse = aSession(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/auth/oauth/:provider/callback",
    LoginResponseSchema,
    () => session,
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

/** The answer does not match the request (400). Whitelisted: the page says so. */
export function completeOAuthStateInvalidMock(
  options: MockOptions = {},
): AnyMock {
  return failsWith(
    "POST",
    "/api/auth/oauth/:provider/callback",
    aProblem({ code: "oauth_state_invalid", status: 400 }),
    options,
  );
}

/**
 * The address the provider gave belongs to an account that is not linked to it
 * (409). **Not a failure**, and the screen does not word it as one.
 */
export function completeOAuthEmailTakenMock(
  options: MockOptions = {},
): AnyMock {
  return failsWith(
    "POST",
    "/api/auth/oauth/:provider/callback",
    aProblem({ code: "email_taken", status: 409 }),
    options,
  );
}

/* --------------------------------------------------------------- the catalogue */

export function listProductsMock(
  products: readonly Product[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/products*",
    ListProductsResponseSchema,
    () => ({ items: [...products], meta: aPageMeta(products.length) }),
    200,
    options,
  );
}

/**
 * The catalogue as answered to **one** set of parameters, and to no other.
 *
 * `buildResponseBody` cannot see the request, so the query is pinned in `matchUrl`,
 * the way `rankingPairMock` pins its pair. That is what makes a test about a filter
 * worth something: a screen that dropped `species=cat` would ask for a URL this mock
 * does not match, and the test would fail by name instead of quietly reading the
 * unfiltered list.
 *
 * `query` is written exactly as the generated client spells it — `page`, `pageSize`,
 * `search`, `species`, `form`, `lifeStage`, `category`, `targets`, in that order,
 * with whatever is undefined left out.
 */
export function listProductsQueryMock(
  query: string,
  products: readonly Product[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    `/api/products?${query}*`,
    ListProductsResponseSchema,
    () => ({ items: [...products], meta: aPageMeta(products.length) }),
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

export function productMock(
  product: Product = aProduct(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/products/:productId",
    ProductSchema,
    () => product,
    200,
    options,
  );
}

export function productEvaluationMock(
  evaluation: Evaluation = anEvaluation(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/products/:productId/evaluation",
    EvaluationSchema,
    () => evaluation,
    200,
    options,
  );
}

export function productAlternativesMock(
  alternatives: readonly Alternative[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/products/:productId/alternatives*",
    ListAlternativesResponseSchema,
    () => ({ items: [...alternatives], meta: aPageMeta(alternatives.length) }),
    200,
    options,
  );
}

/* ---------------------------------------------------------------- the rankings */

export function rankingCategoriesMock(
  categories: readonly RankingCategory[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/rankings",
    ListRankingCategoriesResponseSchema,
    () => ({ categories: [...categories] }),
    200,
    options,
  );
}

/**
 * Any ranking, whichever pair is asked for. This is the brick of a scenario: it is
 * the empty list a screen falls back on, not the ranking of one animal.
 */
export function rankingMock(
  entries: readonly RankingEntry[] = [],
  category: RankingCategory = aRankingCategory({
    productCount: entries.length,
  }),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/rankings/:categoryKey*",
    RankingSchema,
    () => ({ items: [...entries], meta: aPageMeta(entries.length), category }),
    200,
    options,
  );
}

/**
 * The ranking of **one (category, species) pair**, answered only to a request that
 * asks for that very pair.
 *
 * `buildResponseBody` cannot see the request, so the pair is pinned in `matchUrl`:
 * the path names the category and the query names the animal, exactly as
 * `getRanking` now requires. That is what makes a test about the pair worth
 * something — a screen that dropped the species would ask for a URL no mock
 * matches, and the test would fail by name instead of quietly reading somebody
 * else's list.
 */
export function rankingPairMock(
  category: RankingCategory,
  entries: readonly RankingEntry[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    `/api/rankings/${category.categoryKey}?species=${category.species}*`,
    RankingSchema,
    () => ({ items: [...entries], meta: aPageMeta(entries.length), category }),
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

/* ----------------------------------------------------------------- the lookups */

/** The answer of `POST /api/lookups`, one body per call. */
export function createLookupMock(
  results: readonly LookupResult[],
  options: MockOptions = {},
): AnyMock {
  return answersInTurn("POST", "/api/lookups", LookupResultSchema, results, {
    priority: PRIORITY.TEST,
    ...options,
  });
}

/** The readings the client makes while the search is `pending`, one body per call. */
export function getLookupMock(
  results: readonly LookupResult[],
  options: MockOptions = {},
): AnyMock {
  return answersInTurn(
    "GET",
    "/api/lookups/:lookupId",
    LookupResultSchema,
    results,
    { priority: PRIORITY.TEST, ...options },
  );
}

/**
 * The answer to a choice — a candidate, or «non è tra questi».
 *
 * One mock answers both, because the server does: the two are the same operation with
 * a different body, and what the client sent is read in the test, off the request.
 */
export function selectLookupCandidateMock(
  results: readonly LookupResult[],
  options: MockOptions = {},
): AnyMock {
  return answersInTurn(
    "POST",
    "/api/lookups/:lookupId/select",
    LookupResultSchema,
    results,
    { priority: PRIORITY.TEST, ...options },
  );
}

/* ------------------------------------------------------- the scan refinements */

/**
 * The one paid call of the scanning screen, answered with the tidied reading.
 *
 * The body is fixed and does not look at what was sent: the server's real
 * guarantees — the model's own confidence, the grounding on the text — are
 * `textGate.ts` and the backend's business, and the e2e path under test is
 * *what the screen does with the answer*, not whether the model was honest.
 * The schema check still holds: a body that `ScanRefinementSchema` refuses is
 * a body no backend would ever send.
 */
export function refineScanTextMock(
  refinement: ScanRefinement = {
    text: "Purina One Adult Chicken",
    brand: "Purina One",
    name: "Adult Chicken",
    confidence: 0.92,
  },
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/scan/refinements",
    ScanRefinementSchema,
    () => refinement,
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

/* ------------------------------------------------------------- the review edits */
export function submitReviewEditMock(
  reviewEdit: ReviewEdit = aReviewEdit(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/evaluations/:evaluationId/edits",
    ReviewEditSchema,
    () => reviewEdit,
    201,
    { priority: PRIORITY.TEST, ...options },
  );
}

/** An empty queue of proposals: the brick a scenario holds, with no state. */
export function listReviewEditsMock(
  reviewEdits: readonly ReviewEdit[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/admin/review-edits*",
    ListReviewEditsResponseSchema,
    () => ({ items: [...reviewEdits], meta: aPageMeta(reviewEdits.length) }),
    200,
    options,
  );
}

/** The counter of the month: a quiet one unless a test hands over its own. */
export function providerUsageMock(
  report: ProviderUsageReport = aProviderUsageReport(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/admin/usage",
    ProviderUsageReportSchema,
    () => report,
    200,
    options,
  );
}

/** The same for the reports. */
export function listProductReportsMock(
  lines: readonly AdminProductReport[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/admin/product-reports*",
    ListProductReportsResponseSchema,
    () => ({ items: [...lines], meta: aPageMeta(lines.length) }),
    200,
    options,
  );
}

/** What a decision answered, and the queue as it is after it. */
export type ReviewEditQueue = {
  /** The three mocks, to spread into the list a test installs. */
  mocks: AnyMock[];
  /** Which decisions were asked for, in order, for a test to read. */
  decisions: string[];
};

/**
 * The admin queue and the two decisions, sharing one variable.
 *
 * Approving or rejecting takes the proposal out of the queue — which is what the
 * administrator sees — and the queue is read again because the decision invalidates
 * its tag. Three mocks around one piece of state, not one mock branching on the body.
 */
export function reviewEditQueueMocks(
  reviewEdit: ReviewEdit = aReviewEdit(),
): ReviewEditQueue {
  let pending: ReviewEdit | null = reviewEdit;
  const decisions: string[] = [];

  const queue = answers(
    "GET",
    "/api/admin/review-edits*",
    ListReviewEditsResponseSchema,
    () => {
      const items = pending === null ? [] : [pending];
      return { items, meta: aPageMeta(items.length) };
    },
    200,
  );

  const approve: SchemaAwareMock<ReviewEdit> = {
    method: "POST",
    matchUrl: "/api/admin/review-edits/:reviewEditId/approve",
    priority: PRIORITY.BASE,
    status: () => Promise.resolve(200),
    buildResponseBody: () => {
      decisions.push("approve");
      pending = null;
      return Promise.resolve(
        aReviewEdit({
          ...reviewEdit,
          status: "approved",
          decidedAt: "2026-03-15T10:00:00.000Z",
          decidedBy: "usr-admin",
          resultingEvaluationId: "evl-buona-crocchetta-2",
        }),
      );
    },
    responseSchema: ReviewEditSchema,
  };

  const reject: SchemaAwareMock<ReviewEdit> = {
    method: "POST",
    matchUrl: "/api/admin/review-edits/:reviewEditId/reject",
    priority: PRIORITY.BASE,
    status: () => Promise.resolve(200),
    buildResponseBody: () => {
      decisions.push("reject");
      pending = null;
      return Promise.resolve(
        aReviewEdit({
          ...reviewEdit,
          status: "rejected",
          decidedAt: "2026-03-15T10:00:00.000Z",
          decidedBy: "usr-admin",
          rejectionReason:
            "L'etichetta del formato da 12 kg dice un'altra cosa",
        }),
      );
    },
    responseSchema: ReviewEditSchema,
  };

  return { mocks: [queue, approve, reject], decisions };
}

/* --------------------------------------------------- the reports on a product */

/** A report accepted: `201`, with the report as it was born. */
export function reportProductMock(
  report: ProductReport = aProductReport(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/products/:productId/reports",
    ProductReportSchema,
    () => report,
    201,
    { priority: PRIORITY.TEST, ...options },
  );
}

/** The `409` of somebody who already has an open report on this product. */
export function reportProductLimitReachedMock(
  options: MockOptions = {},
): AnyMock {
  return failsWith(
    "POST",
    "/api/products/:productId/reports",
    aProblem({ status: 409, code: "product_report_limit_reached" }),
    { priority: PRIORITY.TEST, ...options },
  );
}

/** What the queue answered, and what was asked of it. */
export type ProductReportQueue = {
  /** The two mocks, to spread into the list a test installs. */
  mocks: AnyMock[];
  /** The bodies of the transitions that were asked for, in order. */
  transitions: unknown[];
};

/** How a test wants the queue to behave when the transition comes back. */
export type ProductReportQueueOptions = {
  /** The report the transition answers with. Default: a closed one. */
  readonly answersWith?: ProductReport;
  /**
   * Whether the line leaves the queue afterwards. Closing takes it out of the
   * default filter (`?status=open`); taking a report on leaves it there, in its
   * new state, which is what an administrator sees. Default `true`.
   */
  readonly leavesQueue?: boolean;
};

/**
 * The administrator's queue and the transition, sharing one variable.
 *
 * `buildResponseBody` is called on every request but never sees the body, so a
 * test that wants the other transition builds the mocks with
 * `answersWith` / `leavesQueue` rather than making one mock branch: that is the
 * «one mock per behaviour» rule of the `nutrevo-mocks` skill.
 */
export function productReportQueueMocks(
  line: AdminProductReport = anAdminProductReport(),
  options: ProductReportQueueOptions = {},
): ProductReportQueue {
  const answered = options.answersWith ?? aResolvedProductReport();
  const leavesQueue = options.leavesQueue ?? true;

  let open: AdminProductReport | null = line;
  const transitions: unknown[] = [];

  const queue = answers(
    "GET",
    "/api/admin/product-reports*",
    ListProductReportsResponseSchema,
    () => {
      const items = open === null ? [] : [open];
      return { items, meta: aPageMeta(items.length) };
    },
    200,
  );

  const move: SchemaAwareMock<ProductReport> = {
    method: "POST",
    matchUrl: "/api/admin/product-reports/:reportId/status",
    priority: PRIORITY.BASE,
    status: () => Promise.resolve(200),
    buildResponseBody: () => {
      transitions.push(answered.status);
      if (leavesQueue) {
        open = null;
      } else {
        open = { ...line, report: answered };
      }
      return Promise.resolve(answered);
    },
    responseSchema: ProductReportSchema,
  };

  return { mocks: [queue, move], transitions };
}

/* ------------------------------------------- what an administrator does to one */

/** A withdrawal: the trace the server wrote. */
export function retireProductMock(
  change: ProductChange = {
    id: "chg-1",
    productId: aProduct().id,
    action: "retired",
    actorId: "usr-admin",
    reason: "I dati vengono da una pagina che descrive un altro formato",
    createdAt: "2026-03-15T11:00:00.000Z",
  },
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/admin/products/:productId/retire",
    ProductChangeSchema,
    () => change,
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

/**
 * A correction: the product, **the new version of the evaluation** and the
 * trace. The evaluation always comes back, because an edit always produces one.
 */
export function updateProductMock(
  result: UpdateProductResponse = {
    product: aProduct(),
    evaluation: anEvaluation(),
    change: {
      id: "chg-2",
      productId: aProduct().id,
      action: "updated",
      actorId: "usr-admin",
      reason: "La composizione è quella del sacco da 12 kg",
      createdAt: "2026-03-15T11:30:00.000Z",
      evaluationId: anEvaluation().id,
    },
  },
  options: MockOptions = {},
): AnyMock {
  return answers(
    "PATCH",
    "/api/admin/products/:productId",
    UpdateProductResponseSchema,
    () => result,
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

/**
 * Cataloguing by hand: the product, its **first** evaluation and the trace, `201`.
 *
 * The product is the catalogue's own `aProduct`, so a test that follows the link to
 * its sheet finds the sheet mocked by the base scenario.
 */
export function createProductMock(
  result: CreateProductResponse = {
    product: aProduct(),
    evaluation: anEvaluation(),
    change: {
      id: "chg-3",
      productId: aProduct().id,
      action: "created",
      actorId: "usr-admin",
      reason: "Catalogued by hand from shop.example.com",
      createdAt: "2026-03-15T12:00:00.000Z",
      evaluationId: anEvaluation().id,
    },
  },
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/admin/products",
    CreateProductResponseSchema,
    () => result,
    201,
    { priority: PRIORITY.TEST, ...options },
  );
}

/** Cataloguing a product the catalogue already holds: the `409` names it. */
export function duplicateProductMock(
  existing: DuplicateProductProblem["existing"] = {
    id: aProduct().id,
    brand: aProduct().brand,
    name: aProduct().name,
    matchedBy: "name",
  },
  options: MockOptions = {},
): AnyMock {
  const body: DuplicateProductProblem = {
    ...aProblem({ code: "duplicate_product", status: 409 }),
    code: "duplicate_product",
    existing,
  };
  return {
    method: "POST",
    matchUrl: "/api/admin/products",
    priority: options.priority ?? PRIORITY.TEST,
    ...(options.delay === undefined ? {} : { delay: options.delay }),
    status: () => Promise.resolve(409),
    buildResponseBody: () => Promise.resolve(body),
    responseSchema: DuplicateProductProblemSchema,
  };
}

/**
 * Reading a product page: **a draft, and nothing saved**. The default is the page of
 * the product every test starts from, so the form comes back filled with the recipe
 * the rest of the suite already knows.
 */
export function extractProductMock(
  result: ExtractProductResponse = {
    draft: {
      brand: aProduct().brand,
      name: aProduct().name,
      species: aProduct().species,
      form: aProduct().form,
      lifeStage: aProduct().lifeStage,
      category: aProduct().category,
      targets: [],
      recipe: aProduct().recipe,
      analyticalConstituents: aProduct().analyticalConstituents,
      sources: [
        {
          url: "https://shop.example.com/adult-chicken",
          retrievedAt: "2026-03-15T12:00:00.000Z",
          kind: "other",
        },
      ],
    },
  },
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/admin/products/extract",
    ExtractProductResponseSchema,
    () => result,
    200,
    { priority: PRIORITY.TEST, ...options },
  );
}

/* ----------------------------------------------------------------------- the me */

export function listFavoritesMock(
  favorites: readonly Favorite[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/me/favorites*",
    ListFavoritesResponseSchema,
    () => ({ items: [...favorites], meta: aPageMeta(favorites.length) }),
    200,
    options,
  );
}

export function addFavoriteMock(
  favorite: Favorite = aFavorite(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "PUT",
    "/api/me/favorites/:productId",
    FavoriteSchema,
    () => favorite,
    201,
    options,
  );
}

export function removeFavoriteMock(options: MockOptions = {}): AnyMock {
  return answersNoContent("DELETE", "/api/me/favorites/:productId", options);
}

/**
 * The favourites as a little store: adding fills the list, removing empties it.
 *
 * The suite keeps one product at a time among the favourites, which is all the paths
 * need, and `MockType` cannot read the identifier out of the URL anyway: the three
 * mocks share one boolean instead of pretending to.
 */
export function favoritesMocks(favorite: Favorite = aFavorite()): AnyMock[] {
  let saved = false;

  const list = answers(
    "GET",
    "/api/me/favorites*",
    ListFavoritesResponseSchema,
    () => {
      const items = saved ? [favorite] : [];
      return { items, meta: aPageMeta(items.length) };
    },
    200,
  );

  const add: SchemaAwareMock<Favorite> = {
    method: "PUT",
    matchUrl: "/api/me/favorites/:productId",
    priority: PRIORITY.BASE,
    status: () => Promise.resolve(201),
    buildResponseBody: () => {
      saved = true;
      return Promise.resolve(favorite);
    },
    responseSchema: FavoriteSchema,
  };

  const remove: SchemaAwareMock<undefined> = {
    method: "DELETE",
    matchUrl: "/api/me/favorites/:productId",
    priority: PRIORITY.BASE,
    status: () => Promise.resolve(204),
    buildResponseBody: () => {
      saved = false;
      return Promise.resolve(undefined);
    },
  };

  return [list, add, remove];
}

/**
 * The family of the user, as one little store the four operations share.
 *
 * The same shape and the same reason as `favoritesMocks`: a `MockType` cannot read
 * the identifier out of the URL nor the body out of the request, so the three writes
 * answer with the pet the test hands over — what the form really sent is read in the
 * test, off the request — and the list answers from what was last written.
 * `family` starts empty unless the test says otherwise, which is what the first visit
 * of a new account looks like.
 */
export function petsMocks(
  answersOf: { created?: Pet; updated?: Pet; family?: readonly Pet[] } = {},
): AnyMock[] {
  let family: Pet[] = [...(answersOf.family ?? [])];

  const list = answers("GET", "/api/pets", ListPetsResponseSchema, () => ({
    items: [...family],
  }));

  const create: SchemaAwareMock<Pet> = {
    method: "POST",
    matchUrl: "/api/pets",
    priority: PRIORITY.BASE,
    status: () => Promise.resolve(201),
    buildResponseBody: () => {
      const pet = answersOf.created ?? aPet();
      family = [...family, pet];
      return Promise.resolve(pet);
    },
    responseSchema: PetSchema,
  };

  const update: SchemaAwareMock<Pet> = {
    method: "PUT",
    matchUrl: "/api/pets/:petId",
    priority: PRIORITY.BASE,
    status: () => Promise.resolve(200),
    buildResponseBody: () => {
      const pet = answersOf.updated ?? aPet();
      family = family.map((member) => (member.id === pet.id ? pet : member));
      return Promise.resolve(pet);
    },
    responseSchema: PetSchema,
  };

  const remove: SchemaAwareMock<undefined> = {
    method: "DELETE",
    matchUrl: "/api/pets/:petId",
    priority: PRIORITY.BASE,
    status: () => Promise.resolve(204),
    buildResponseBody: () => {
      family = [];
      return Promise.resolve(undefined);
    },
  };

  return [list, create, update, remove];
}

export function listHistoryMock(
  entries: readonly HistoryEntry[] = [],
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/me/history*",
    ListHistoryResponseSchema,
    () => ({ items: [...entries], meta: aPageMeta(entries.length) }),
    200,
    options,
  );
}

export function recordHistoryEntryMock(
  entry: HistoryEntry = aHistoryEntry(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "POST",
    "/api/me/history",
    HistoryEntrySchema,
    () => entry,
    201,
    options,
  );
}

export function deleteHistoryEntryMock(options: MockOptions = {}): AnyMock {
  return answersNoContent("DELETE", "/api/me/history/:entryId", options);
}

export function dietaryPreferencesMock(
  preferences: DietaryPreferences = emptyDietaryPreferences(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "GET",
    "/api/me/preferences",
    DietaryPreferencesSchema,
    () => preferences,
    200,
    options,
  );
}

export function updateDietaryPreferencesMock(
  preferences: DietaryPreferences = emptyDietaryPreferences(),
  options: MockOptions = {},
): AnyMock {
  return answers(
    "PUT",
    "/api/me/preferences",
    DietaryPreferencesSchema,
    () => preferences,
    200,
    options,
  );
}

/** Everything the signed in user owns, answering 401: nobody is signed in. */
export function signedOutMeMocks(): AnyMock[] {
  const unauthorized = aProblem({ code: "unauthorized", status: 401 });
  return [
    failsWith("GET", "/api/me/favorites*", unauthorized, {
      priority: PRIORITY.BASE,
    }),
    failsWith("GET", "/api/me/history*", unauthorized, {
      priority: PRIORITY.BASE,
    }),
    failsWith("POST", "/api/me/history", unauthorized, {
      priority: PRIORITY.BASE,
    }),
    failsWith("GET", "/api/me/preferences", unauthorized, {
      priority: PRIORITY.BASE,
    }),
  ];
}

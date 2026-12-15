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
  DietaryPreferencesSchema,
  EvaluationSchema,
  FavoriteSchema,
  HistoryEntrySchema,
  ListAlternativesResponseSchema,
  ListFavoritesResponseSchema,
  ListHistoryResponseSchema,
  ListProductsResponseSchema,
  ListRankingCategoriesResponseSchema,
  ListReviewEditsResponseSchema,
  LoginResponseSchema,
  LookupResultSchema,
  ProductSchema,
  RankingSchema,
  ReviewEditSchema,
  SessionUserSchema,
  type Alternative,
  type DietaryPreferences,
  type Evaluation,
  type Favorite,
  type HistoryEntry,
  type LoginResponse,
  type LookupResult,
  type Problem,
  type Product,
  type RankingCategory,
  type RankingEntry,
  type ReviewEdit,
  type SessionUser,
} from "@nutrevo/contracts";
import { aPageMeta, aRankingCategory } from "./factories/discovery";
import { anEvaluation } from "./factories/evaluation";
import {
  aFavorite,
  aHistoryEntry,
  emptyDietaryPreferences,
} from "./factories/me";
import { aProblem, ProblemResponseSchema } from "./factories/problem";
import { aProduct } from "./factories/product";
import { aReviewEdit } from "./factories/reviewEdit";
import { aSession, aUser } from "./factories/auth";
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

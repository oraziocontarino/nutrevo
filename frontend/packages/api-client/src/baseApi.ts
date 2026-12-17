/**
 * The single door every HTTP call of the frontend goes through.
 *
 * This is the only file of `frontend/` allowed to reach the network: the lint forbids
 * `fetch`, `axios` and `XMLHttpRequest` everywhere else and excludes this file alone
 * (CLAUDE.md, «Regole che non si discutono»). Do not move the `fetchBaseQuery` line.
 *
 * No endpoint is declared here either — they are all generated from
 * `contracts/openapi.json` into `generated/` and injected onto this very api, then
 * enriched in `enhanced/`, which is where the hooks components may import come from.
 */
import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
  type FetchBaseQueryMeta,
} from "@reduxjs/toolkit/query/react";
import { isNutrevoThunkExtra, type NutrevoThunkExtra } from "./extra.js";
import { sessionEnded, sessionStarted } from "./slices/authSlice.js";
import { StoredSessionSchema } from "./tokenStorage.js";

/**
 * Operations called without a token, by their `operationId`. The catalogue and the
 * rankings are public, and the whole way **into** a session is open by nature: you
 * cannot be asked for a token in order to get one.
 *
 * `changePassword` is the one door of `/api/auth/` that is **not** here: it changes the
 * password of whoever is signed in, so it needs the token of that very session.
 *
 * A 401 on one of these starts no renewal: there was no session to renew.
 * `baseApi.test.ts` checks this set against `contracts/openapi.json`, so an operation
 * that stops being open cannot be left behind here.
 */
export const PUBLIC_ENDPOINTS: ReadonlySet<string> = new Set([
  "getHealth",
  "getCapabilities",
  "login",
  "refreshSession",
  "register",
  "requestPasswordReset",
  "resetPassword",
  "getAuthProviders",
  "startOAuth",
  "completeOAuth",
  "listProducts",
  "getProduct",
  "listProductAlternatives",
  "getProductEvaluation",
  "listRankingCategories",
  "getRanking",
  "listEvaluationReviewEdits",
]);

/**
 * The path the renewal is spent on. The generated `refreshSession` endpoint is not used
 * for it on purpose: a renewal must not become a cache entry, and must not be able to
 * recurse through this very base query.
 */
const REFRESH_PATH = "/api/auth/refresh";

export type AppBaseQuery = BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError,
  object,
  FetchBaseQueryMeta
>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The tokens held in the `auth` slice, read without asserting the shape of the state. */
function readTokens(state: unknown): {
  accessToken: string | null;
  refreshToken: string | null;
} {
  if (isRecord(state) && isRecord(state["auth"])) {
    const auth = state["auth"];
    const accessToken = auth["accessToken"];
    const refreshToken = auth["refreshToken"];
    return {
      accessToken: typeof accessToken === "string" ? accessToken : null,
      refreshToken: typeof refreshToken === "string" ? refreshToken : null,
    };
  }
  return { accessToken: null, refreshToken: null };
}

/**
 * One `fetchBaseQuery` per base url. The url is an option of `createNutrevoStore`, while
 * the api is a module level singleton the codegen injects into: the two meet here.
 */
const queriesByBaseUrl = new Map<string, AppBaseQuery>();

function rawQueryFor(baseUrl: string): AppBaseQuery {
  const existing = queriesByBaseUrl.get(baseUrl);
  if (existing !== undefined) {
    return existing;
  }
  const created: AppBaseQuery = fetchBaseQuery({
    baseUrl,
    prepareHeaders: (headers, { endpoint, getState }) => {
      if (PUBLIC_ENDPOINTS.has(endpoint)) {
        return headers;
      }
      const { accessToken } = readTokens(getState());
      if (accessToken !== null) {
        headers.set("Authorization", `Bearer ${accessToken}`);
      }
      return headers;
    },
  });
  queriesByBaseUrl.set(baseUrl, created);
  return created;
}

/** The renewal query carries no `Authorization`: the access token it would send is dead. */
const refreshQueriesByBaseUrl = new Map<string, AppBaseQuery>();

function refreshQueryFor(baseUrl: string): AppBaseQuery {
  const existing = refreshQueriesByBaseUrl.get(baseUrl);
  if (existing !== undefined) {
    return existing;
  }
  const created: AppBaseQuery = fetchBaseQuery({ baseUrl });
  refreshQueriesByBaseUrl.set(baseUrl, created);
  return created;
}

type BaseQueryApi = Parameters<AppBaseQuery>[1];

/**
 * The renewal in flight, one per store: whoever meets a 401 while one is running waits
 * for that promise instead of starting a second one. Keyed by the store's own extra
 * argument, so two stores — two tests — never share a gate.
 */
const renewals = new WeakMap<NutrevoThunkExtra, Promise<boolean>>();

/** Spends the refresh token once. Says whether the caller may try its request again. */
async function performRenewal(
  api: BaseQueryApi,
  extraOptions: object,
  extra: NutrevoThunkExtra,
): Promise<boolean> {
  const { refreshToken } = readTokens(api.getState());
  if (refreshToken === null) {
    api.dispatch(sessionEnded());
    return false;
  }

  const result = await refreshQueryFor(extra.baseUrl)(
    { url: REFRESH_PATH, method: "POST", body: { refreshToken } },
    api,
    extraOptions,
  );

  // The answer is read through the contract: a body that is not a `LoginResponse` is a
  // body that said nothing, and a renewal that said nothing is a failed renewal.
  const parsed = StoredSessionSchema.safeParse(result.data);
  if (result.error !== undefined || !parsed.success) {
    api.dispatch(sessionEnded());
    return false;
  }

  // Writing the new tokens to `TokenStorage` is the listener's job, in `store.ts`:
  // this file only decides, and there is exactly one place that persists a session.
  api.dispatch(sessionStarted(parsed.data));
  return true;
}

/** `performRenewal`, but at most one at a time per store. */
function renewSession(
  api: BaseQueryApi,
  extraOptions: object,
  extra: NutrevoThunkExtra,
): Promise<boolean> {
  const inFlight = renewals.get(extra);
  if (inFlight !== undefined) {
    return inFlight;
  }
  // `performRenewal` runs up to its first await synchronously, so the gate below is set
  // before any other caller can observe its absence.
  const started = performRenewal(api, extraOptions, extra);
  renewals.set(extra, started);
  void started.finally(() => {
    if (renewals.get(extra) === started) {
      renewals.delete(extra);
    }
  });
  return started;
}

/**
 * The base query every endpoint uses: one attempt, and on a 401 a single serialized
 * renewal before one retry. Public operations are left alone — neither the header nor
 * the renewal applies to them.
 */
export const baseQueryWithReauth: AppBaseQuery = async (
  args,
  api,
  extraOptions,
) => {
  const extra = api.extra;
  if (!isNutrevoThunkExtra(extra)) {
    throw new Error(
      "The store was not built by createNutrevoStore: the base query has no baseUrl and no tokenStorage.",
    );
  }

  const result = await rawQueryFor(extra.baseUrl)(args, api, extraOptions);

  if (result.error?.status !== 401 || PUBLIC_ENDPOINTS.has(api.endpoint)) {
    return result;
  }

  const renewed = await renewSession(api, extraOptions, extra);
  return renewed
    ? await rawQueryFor(extra.baseUrl)(args, api, extraOptions)
    : result;
};

/**
 * The api itself: no endpoint, on purpose. `generated/` injects them, `enhanced/`
 * attaches the tags and exports the hooks components are allowed to import.
 */
export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    "Session",
    "Product",
    "Evaluation",
    "Lookup",
    "ReviewEdit",
    "ProductReport",
    "Ranking",
    "Favorite",
    "History",
    "DietaryPreferences",
    "Pet",
  ],
  endpoints: () => ({}),
});

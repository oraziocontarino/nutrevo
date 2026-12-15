/**
 * The one way a Nutrevo store is built, and the only place where the web app and the
 * mobile app differ: `baseUrl` and `tokenStorage`.
 *
 * ```ts
 * // apps/web
 * const store = createNutrevoStore({ baseUrl: "", tokenStorage: localStorageTokenStorage });
 * // apps/mobile
 * const store = createNutrevoStore({ baseUrl: API_URL, tokenStorage: secureStoreTokenStorage });
 * ```
 *
 * An app never calls `configureStore` itself and never re-mounts the middleware: if it
 * needs a difference between the platforms, that difference becomes an option here.
 * There is no React `Provider` in this package either — the apps use the one of
 * `react-redux` around the store this factory gives them.
 */
import {
  combineReducers,
  configureStore,
  createListenerMiddleware,
  isAnyOf,
} from "@reduxjs/toolkit";
import { setupListeners } from "@reduxjs/toolkit/query";
import { baseApi } from "./baseApi.js";
import type { NutrevoThunkExtra } from "./extra.js";
import { apiErrorMiddleware } from "./middleware/apiError/index.js";
import {
  authSlice,
  rehydrateSession,
  sessionEnded,
  sessionStarted,
} from "./slices/authSlice.js";
import type { TokenStorage } from "./tokenStorage.js";

const rootReducer = combineReducers({
  [baseApi.reducerPath]: baseApi.reducer,
  [authSlice.reducerPath]: authSlice.reducer,
});

/**
 * The shape of the whole state. Taken from the reducers and not from the store, so that
 * a selector can be typed without waiting for the store that holds it.
 */
export type RootState = ReturnType<typeof rootReducer>;

export interface CreateNutrevoStoreOptions {
  /**
   * Where the API answers. The paths of the contract already start with `/api`, so the
   * web passes `""` behind the reverse proxy and mobile passes an origin.
   */
  baseUrl: string;
  /** `localStorage` on the web, `AsyncStorage` or `expo-secure-store` on mobile. */
  tokenStorage: TokenStorage;
  /** For tests, and for a server rendered first paint. */
  preloadedState?: Partial<RootState>;
}

/**
 * Keeps `TokenStorage` in step with the session held in memory. One place writes to
 * storage, and it is this listener: whoever ends a session only has to dispatch.
 */
function createSessionPersistence(tokenStorage: TokenStorage) {
  const listener = createListenerMiddleware();
  listener.startListening({
    matcher: isAnyOf(sessionStarted, sessionEnded),
    effect: async (action) => {
      try {
        if (sessionStarted.match(action)) {
          await tokenStorage.set(action.payload);
        } else {
          await tokenStorage.clear();
        }
      } catch {
        // Storage can be denied, and a session that only lives in memory still works.
      }
    },
  });
  return listener;
}

export function createNutrevoStore(options: CreateNutrevoStoreOptions) {
  const { baseUrl, tokenStorage, preloadedState } = options;

  const extra: NutrevoThunkExtra = { baseUrl, tokenStorage };
  const sessionPersistence = createSessionPersistence(tokenStorage);

  const store = configureStore({
    reducer: rootReducer,
    ...(preloadedState !== undefined && { preloadedState }),
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({ thunk: { extraArgument: extra } })
        // A listener sees an action before anything else reacts to it.
        .prepend(sessionPersistence.middleware)
        // The order below is the one the skill fixes: the api first, so that the error
        // middleware sees every rejection it produces.
        .concat(baseApi.middleware)
        .concat(apiErrorMiddleware),
  });

  // Lets RTK Query refetch when the app comes back or the network returns.
  setupListeners(store.dispatch);

  // Reads back the session parked by the previous run. Until it answers, the auth
  // status is `unknown` and the app shows neither signed in nor signed out.
  void store.dispatch(rehydrateSession());

  return store;
}

export type AppStore = ReturnType<typeof createNutrevoStore>;
export type AppDispatch = AppStore["dispatch"];

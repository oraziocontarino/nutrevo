/**
 * The public surface of `@nutrevo/api-client`.
 *
 * Everything an app needs: the store factory, the typed hooks, the endpoint hooks of
 * `enhanced/`, the auth slice and the error bus. `generated/` is **not** here — the
 * lint forbids importing it from anywhere but `enhanced/`.
 */
export { baseApi, PUBLIC_ENDPOINTS, type AppBaseQuery } from "./baseApi.js";
export {
  createNutrevoStore,
  type AppDispatch,
  type AppStore,
  type CreateNutrevoStoreOptions,
  type RootState,
} from "./store.js";
export { useAppDispatch, useAppSelector } from "./hooks.js";
export { parseRequestBody } from "./parseRequestBody.js";
export {
  createMemoryTokenStorage,
  StoredSessionSchema,
  type StoredSession,
  type TokenStorage,
} from "./tokenStorage.js";
export {
  isNutrevoThunkExtra,
  type NutrevoThunkExtra,
  type WithNutrevoExtra,
} from "./extra.js";
export * from "./slices/index.js";
export * from "./middleware/apiError/index.js";
export * from "./enhanced/index.js";

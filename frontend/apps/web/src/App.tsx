/**
 * The application: the store of api-client, the router, and nothing else.
 *
 * The store is built by `createNutrevoStore`, the one factory both apps use; the
 * web passes `""` as the base URL — the contract's paths already start with
 * `/api` and nginx is in front — and a `TokenStorage` on `localStorage`.
 */
import { Provider } from "react-redux";
import { RouterProvider } from "react-router-dom";
import { createNutrevoStore } from "@nutrevo/api-client";
import { router } from "./app/router";
import { localStorageTokenStorage } from "./platform/localStorageTokenStorage";

/**
 * `VITE_API_BASE_URL` is for a dev run against a backend on another origin; in
 * production it is empty and every call is relative, which is what the reverse
 * proxy expects.
 */
const baseUrl = import.meta.env["VITE_API_BASE_URL"] ?? "";

const store = createNutrevoStore({
  baseUrl,
  tokenStorage: localStorageTokenStorage,
});

export function App() {
  return (
    <Provider store={store}>
      <RouterProvider router={router} />
    </Provider>
  );
}

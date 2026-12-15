/**
 * The three things this hook must never get wrong, one test each.
 *
 * It applies a filter nobody asked for, which is a privilege: it is allowed only
 * on an empty bar, only once, and never at the cost of telling a guest that their
 * session expired. Each of the three has been a defect in a screen before being a
 * rule here.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryTokenStorage,
  createNutrevoStore,
  type AppStore,
  type StoredSession,
} from "@nutrevo/api-client";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
  TEST_BASE_URL,
} from "../test/harness.js";
import {
  EMPTY_PRODUCT_FILTERS,
  type ProductFilters,
} from "./productFilters.js";
import { useSuggestedSpecies } from "./useSuggestedSpecies.js";

const PREFERENCES = { species: "cat", avoidIngredientCategories: [] };

const SESSION: StoredSession = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  expiresAt: "2126-03-14T08:00:00.000Z",
  user: {
    id: "6710f2b1c8a4e2b9d1f0a3c7",
    email: "sara@example.com",
    displayName: "Sara",
    role: "user" as const,
    hasPassword: true,
    linkedProviders: [],
  },
};

/** A store that is already signed in, the way a cold start leaves one. */
async function signedInStore(): Promise<AppStore> {
  const tokenStorage = createMemoryTokenStorage();
  await tokenStorage.set(SESSION);
  const store = createNutrevoStore({ baseUrl: TEST_BASE_URL, tokenStorage });
  await waitFor(() => {
    expect(store.getState().auth.status).toBe("authenticated");
  });
  return store;
}

function mount(store: AppStore, value: ProductFilters) {
  const onApply = vi.fn();
  const rendered = renderHookWithStore(
    (filters: ProductFilters) =>
      useSuggestedSpecies({ value: filters, onApply }),
    { store, initialProps: value },
  );
  return { ...rendered, onApply };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useSuggestedSpecies", () => {
  it("applies the saved animal to an empty bar, once, and says so", async () => {
    installFetch(() => json(PREFERENCES));
    const store = await signedInStore();
    const { result, onApply, rerender } = mount(store, EMPTY_PRODUCT_FILTERS);

    await waitFor(() => {
      expect(onApply).toHaveBeenCalledTimes(1);
    });
    // `replace`: nobody pressed anything, so it must not become a step the back
    // button has to walk through before it leaves the screen.
    expect(onApply).toHaveBeenCalledWith({ targets: [], species: "cat" }, true);

    const applied: ProductFilters = { targets: [], species: "cat" };
    rerender(applied);
    await waitFor(() => {
      expect(result.current.isApplied).toBe(true);
    });
    expect(result.current.species).toBe("cat");

    // The reader clears the bar: the hook has had its one turn and does not take
    // another, or the filter would be one that cannot be removed.
    rerender(EMPTY_PRODUCT_FILTERS);
    expect(onApply).toHaveBeenCalledTimes(1);
    expect(result.current.isApplied).toBe(false);
  });

  it("leaves an explicit intention alone", async () => {
    installFetch(() => json(PREFERENCES));
    const store = await signedInStore();
    const chosen: ProductFilters = { targets: [], species: "dog" };
    const { result, onApply } = mount(store, chosen);

    await waitFor(() => {
      expect(result.current.species).toBe("cat");
    });
    expect(onApply).not.toHaveBeenCalled();
    expect(result.current.isApplied).toBe(false);
  });

  it("stops declaring the filter once it is dismissed", async () => {
    installFetch(() => json(PREFERENCES));
    const store = await signedInStore();
    const { result, rerender, onApply } = mount(store, EMPTY_PRODUCT_FILTERS);

    await waitFor(() => {
      expect(onApply).toHaveBeenCalledTimes(1);
    });
    rerender({ targets: [], species: "cat" });
    await waitFor(() => {
      expect(result.current.isApplied).toBe(true);
    });

    act(() => {
      result.current.dismiss();
    });
    expect(result.current.isApplied).toBe(false);
  });

  it("never asks a guest, so a 401 never reaches the middleware", async () => {
    // Were the question asked, this is what would come back — and a 401 is what the
    // api-client reads as «your session expired», to somebody who never had one.
    const calls = installFetch(() => problem(401, "unauthenticated"));
    const store = createNutrevoStore({
      baseUrl: TEST_BASE_URL,
      tokenStorage: createMemoryTokenStorage(),
    });
    await waitFor(() => {
      expect(store.getState().auth.status).toBe("anonymous");
    });

    const { result, onApply } = mount(store, EMPTY_PRODUCT_FILTERS);

    await waitFor(() => {
      expect(result.current.species).toBeUndefined();
    });
    expect(calls.some((call) => call.path === "/api/me/preferences")).toBe(
      false,
    );
    expect(onApply).not.toHaveBeenCalled();
    expect(store.getState().auth.status).toBe("anonymous");
  });
});

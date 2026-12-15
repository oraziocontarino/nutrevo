/**
 * What belongs to the signed in user: the favourites, the history, the preferences.
 *
 * Every one of them is server data: the tests read it through the mocks, never
 * through a store seeded by hand.
 */
import type {
  DietaryPreferences,
  Favorite,
  HistoryEntry,
} from "@nutrevo/contracts";
import { anEvaluation } from "./evaluation";
import { aProduct } from "./product";

export function aFavorite(overrides: Partial<Favorite> = {}): Favorite {
  const product = overrides.product ?? aProduct();
  return {
    id: "fav-1",
    product,
    evaluation: overrides.evaluation ?? anEvaluation({ productId: product.id }),
    addedAt: "2026-03-16T09:30:00.000Z",
    ...overrides,
  };
}

export function aHistoryEntry(
  overrides: Partial<HistoryEntry> = {},
): HistoryEntry {
  const product = overrides.product ?? aProduct();
  return {
    id: "hst-1",
    product,
    evaluation: overrides.evaluation ?? anEvaluation({ productId: product.id }),
    viewedAt: "2026-03-16T09:00:00.000Z",
    source: "search",
    ...overrides,
  };
}

/** Preferences that filter nothing: the state a fresh account is in. */
export function emptyDietaryPreferences(
  overrides: Partial<DietaryPreferences> = {},
): DietaryPreferences {
  return { avoidIngredientCategories: [], ...overrides };
}

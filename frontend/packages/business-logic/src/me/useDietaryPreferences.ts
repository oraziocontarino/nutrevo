/**
 * What the user wants kept out of the food they are shown.
 *
 * Preferences filter and sort; they never touch a score. A product does not become
 * worse because somebody avoids grain — it becomes something that is not shown first.
 */
import { useCallback } from "react";
import {
  useGetDietaryPreferencesQuery,
  useUpdateDietaryPreferencesMutation,
} from "@nutrevo/api-client";
import type { DietaryPreferences as Preferences } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface DietaryPreferencesOptions {
  /**
   * Don't ask at all.
   *
   * `/api/me/preferences` is a **private** endpoint: asked while nobody is signed
   * in it answers 401, and a 401 is what the api-client reads as an expired
   * session — a guest would be told they had been signed out of an account they
   * never had. Whoever mounts this hook outside a guarded screen passes
   * `skip: !isAuthenticated` and the question is never asked.
   */
  skip?: boolean;
}

export interface DietaryPreferences {
  preferences: Preferences | undefined;
  update: (next: Preferences) => void;
  isLoading: boolean;
  isSaving: boolean;
  error: QueryError | undefined;
}

export function useDietaryPreferences(
  options: DietaryPreferencesOptions = {},
): DietaryPreferences {
  const { data, isLoading, error } = useGetDietaryPreferencesQuery(undefined, {
    skip: options.skip ?? false,
  });
  const [updatePreferences, { isLoading: isSaving }] =
    useUpdateDietaryPreferencesMutation();

  const update = useCallback(
    (next: Preferences) => {
      // Spelled out field by field: `exactOptionalPropertyTypes` draws a line between
      // «absent» and «present and undefined», and the request must not carry keys the
      // user left unsaid.
      void updatePreferences({
        updateDietaryPreferencesRequest: {
          avoidIngredientCategories: next.avoidIngredientCategories,
          ...(next.species !== undefined && { species: next.species }),
          ...(next.lifeStage !== undefined && { lifeStage: next.lifeStage }),
          ...(next.avoidAdditiveRiskAbove !== undefined && {
            avoidAdditiveRiskAbove: next.avoidAdditiveRiskAbove,
          }),
        },
      });
    },
    [updatePreferences],
  );

  return { preferences: data, update, isLoading, isSaving, error };
}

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

export interface DietaryPreferences {
  preferences: Preferences | undefined;
  update: (next: Preferences) => void;
  isLoading: boolean;
  isSaving: boolean;
  error: QueryError | undefined;
}

export function useDietaryPreferences(): DietaryPreferences {
  const { data, isLoading, error } = useGetDietaryPreferencesQuery();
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

/**
 * What the user wants kept out of the food they are shown, as a form.
 *
 * Validated with `UpdateDietaryPreferencesRequestSchema` — the very schema the backend
 * accepts the request with — and submitted through the RTK Query mutation. Preferences
 * filter and sort; they never touch a score, and this hook knows nothing about one.
 *
 * The fields start empty and are filled from the server the moment the current
 * preferences arrive: `reset` rather than `defaultValues`, because the answer comes
 * after the first render and a `defaultValues` read then would be read too late.
 *
 * A refused `422` lands under the field it is about — the entry is already in the
 * whitelist of `api-client` for `updateDietaryPreferences`. Everything else that can go
 * wrong is the middleware's, which is why there is no `try/catch` here.
 */
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import {
  parseRequestBody,
  useUpdateDietaryPreferencesMutation,
} from "@nutrevo/api-client";
import {
  UpdateDietaryPreferencesRequestSchema,
  type DietaryPreferences as Preferences,
} from "@nutrevo/contracts";
import { useDietaryPreferences } from "../me/useDietaryPreferences.js";
import { applyValidationProblem } from "./applyValidationProblem.js";
import { snapshotFormState } from "./formStateSnapshot.js";
import { contractResolver } from "./contractResolver.js";

export interface DietaryPreferencesFormOptions {
  onDone?: () => void;
}

/**
 * The body the generated endpoint takes, read off the endpoint itself: the lint
 * forbids importing `generated/` from here, and this is the same type without the
 * import.
 */
type UpdateDietaryPreferencesApiBody = Parameters<
  ReturnType<typeof useUpdateDietaryPreferencesMutation>[0]
>[0]["updateDietaryPreferencesRequest"];

export function useDietaryPreferencesForm(
  options: DietaryPreferencesFormOptions = {},
) {
  const { preferences, isLoading } = useDietaryPreferences();
  const [updatePreferences, { isLoading: isSaving }] =
    useUpdateDietaryPreferencesMutation();

  const { control, handleSubmit, formState, setError, reset } =
    useForm<Preferences>({
      resolver: contractResolver(UpdateDietaryPreferencesRequestSchema),
      mode: "onBlur",
      defaultValues: { avoidIngredientCategories: [] },
    });

  // What the server holds becomes what the form holds, once it has arrived.
  useEffect(() => {
    if (preferences !== undefined) {
      reset(preferences);
    }
  }, [preferences, reset]);

  const onSubmit = handleSubmit(async (values) => {
    // The values have already gone through the schema in the resolver and go through
    // it once more here: `parseRequestBody` validates and throws instead of letting a
    // body the contract refuses leave the client. What it bridges is only how an
    // optional field is spelled — react-hook-form widens `species?: Species` to
    // `| undefined`, the generated request type does not, and
    // `exactOptionalPropertyTypes` tells the two apart. The why is in
    // `api-client/src/parseRequestBody.ts`.
    const body = parseRequestBody<UpdateDietaryPreferencesApiBody>(
      UpdateDietaryPreferencesRequestSchema,
      values,
    );

    const result = await updatePreferences({
      updateDietaryPreferencesRequest: body,
    });

    if ("error" in result) {
      applyValidationProblem(
        "updateDietaryPreferences",
        result.error,
        setError,
      );
      return;
    }

    // The saved values are the form's new starting point: resetting to them clears
    // `isDirty` without emptying the fields the user is still looking at.
    reset(result.data);
    options.onDone?.();
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    reset,
    /** The current preferences are still on their way. */
    isLoading,
    isSubmitting: isSaving,
  };
}

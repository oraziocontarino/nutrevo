/**
 * «A problem with this product?» — the proposal to change an evaluation.
 *
 * Validated with `SubmitReviewEditRequestSchema`, the same schema the backend accepts
 * the request with, and submitted through the RTK Query mutation. A refused `422`
 * comes back with a dotted `path` per field — `changes.0.rationale` — and lands under
 * that very input: the entry is in the whitelist of `api-client`, which is what keeps
 * the middleware from turning it into a banner and leaving the fields clean.
 *
 * Everything else that can go wrong is the middleware's, which is why there is no
 * `try/catch` here.
 */
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import {
  parseRequestBody,
  useSubmitReviewEditMutation,
} from "@nutrevo/api-client";
import {
  SubmitReviewEditRequestSchema,
  type SubmitReviewEditRequest,
} from "@nutrevo/contracts";
import { applyValidationProblem } from "../forms/applyValidationProblem.js";
import { snapshotFormState } from "../forms/formStateSnapshot.js";
import { contractResolver } from "../forms/contractResolver.js";

export interface ReviewEditFormOptions {
  onDone?: () => void;
}

/**
 * Which variant of the repeated field is being written.
 *
 * It is not a value of the request — the request carries `changes[].field` — it is
 * the choice the reader makes with a radio, and the form is what turns the choice
 * into the discriminant of the variant underneath.
 */
export type ReviewEditChangeKind = "rationale" | "criterionScore";

/**
 * The body the generated endpoint takes, read off the endpoint itself: the lint
 * forbids importing `generated/` from here, and this is the same type without the
 * import.
 */
type SubmitReviewEditApiBody = Parameters<
  ReturnType<typeof useSubmitReviewEditMutation>[0]
>[0]["submitReviewEditRequest"];

export function useReviewEditForm(
  evaluationId: string,
  options: ReviewEditFormOptions = {},
) {
  const [submitReviewEdit, { isLoading }] = useSubmitReviewEditMutation();

  const { control, handleSubmit, formState, setError, setValue, reset } =
    useForm<SubmitReviewEditRequest>({
      resolver: contractResolver(SubmitReviewEditRequestSchema),
      mode: "onBlur",
      defaultValues: { rationale: "", changes: [] },
    });

  /*
   * The discriminant of the repeated field, written by the form itself: the screen
   * says which variant is being filled in, and `setValue` makes `changes.0.…` exist
   * so the inputs underneath can bind to it through `control`. Both apps did this
   * with the same `useState` and the same effect, which is why it is here.
   */
  const [changeKind, setChangeKind] =
    useState<ReviewEditChangeKind>("rationale");

  useEffect(() => {
    setValue(
      "changes",
      changeKind === "rationale"
        ? [{ field: "rationale", rationale: "" }]
        : [
            {
              field: "criterionScore",
              criterion: "ingredientQuality",
              score: 0,
            },
          ],
    );
  }, [changeKind, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    // `values` has already gone through `SubmitReviewEditRequestSchema` in the
    // resolver, and goes through it once more here: `parseRequestBody` validates and
    // throws rather than letting a body the contract refuses leave the client. What it
    // bridges is only how an optional field is spelled — react-hook-form widens a
    // nested `percentage?: number` to `| undefined`, the generated request type does
    // not, and `exactOptionalPropertyTypes` tells the two apart. The why is in
    // `api-client/src/parseRequestBody.ts`.
    const body = parseRequestBody<SubmitReviewEditApiBody>(
      SubmitReviewEditRequestSchema,
      values,
    );

    const result = await submitReviewEdit({
      evaluationId,
      submitReviewEditRequest: body,
    });

    if ("error" in result) {
      applyValidationProblem("submitReviewEdit", result.error, setError);
      return;
    }

    reset();
    options.onDone?.();
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    /** Which variant of `changes` is open, and the radio's way to switch it. */
    changeKind,
    setChangeKind,
    // `changes` is a repeated field: the screen builds it with `useFieldArray` on
    // `control`, and `setValue`/`reset` are what let it be filled or emptied at once.
    setValue,
    reset,
    isSubmitting: isLoading,
  };
}

/**
 * Rejecting a proposal: the decision and the reason that has to come with it.
 *
 * The pair to `useAdminReviewEditQueue`, exactly the way
 * `useProductReportDecisionForm` is the pair to `useAdminProductReportQueue`: the
 * queue knows about lines, approving and who is still waiting for an answer; this
 * one knows about a field, a floor of ten characters and a submit. Two queues in
 * one panel that worked in two different ways would be a panel learnt twice.
 *
 * **The floor is the contract's rule, not a rule written here.** The resolver uses
 * `RejectReviewEditRequestSchema`, whose `min` is `MIN_REVIEW_EDIT_REASON_LENGTH`
 * — the same body the route refuses. A length copied into this file would be a
 * second truth, and the day the contract moved it one of the two would be wrong.
 *
 * A refused `422` lands under the field it belongs to: the entry is in the
 * whitelist of `api-client`. Everything else that can go wrong is the
 * middleware's, which is why there is no `try/catch`.
 */
import { useRejectReviewEditMutation } from "@nutrevo/api-client";
import { useForm } from "react-hook-form";
import {
  RejectReviewEditRequestSchema,
  type RejectReviewEditRequest,
} from "@nutrevo/contracts";
import { applyValidationProblem } from "../forms/applyValidationProblem.js";
import { snapshotFormState } from "../forms/formStateSnapshot.js";
import { contractResolver } from "../forms/contractResolver.js";

export interface ReviewEditDecisionFormOptions {
  /** Called once the rejection has been accepted, never when it was refused. */
  onDone?: () => void;
}

export function useReviewEditDecisionForm(
  reviewEditId: string,
  options: ReviewEditDecisionFormOptions = {},
) {
  const [rejectReviewEdit, { isLoading }] = useRejectReviewEditMutation();

  const { control, handleSubmit, formState, setError, reset } =
    useForm<RejectReviewEditRequest>({
      resolver: contractResolver(RejectReviewEditRequestSchema),
      mode: "onBlur",
      defaultValues: { reason: "" },
    });

  const onSubmit = handleSubmit(async (values) => {
    const result = await rejectReviewEdit({
      reviewEditId,
      rejectReviewEditRequest: { reason: values.reason },
    });

    if ("error" in result) {
      applyValidationProblem("rejectReviewEdit", result.error, setError);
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
    reset,
    isSubmitting: isLoading,
  };
}

/**
 * Closing a report: the transition and the note that has to come with it.
 *
 * The pair to `useAdminProductReportQueue`, the way `useReviewEditForm` is the
 * pair to its domain hook: the queue knows about lines, filters and taking a
 * report on; this one knows about a field, a floor of ten characters and a submit.
 *
 * **The note is the contract's rule, not a rule written here.** The resolver uses
 * `UpdateProductReportStatusRequestSchema`, whose `refine` refuses a closure with
 * no note and puts the message on `note` — the same body the route refuses. A
 * length copied into this file would be a second truth, and the day the contract
 * moved it one of the two would be wrong.
 *
 * A refused `422` lands under the field it belongs to: the entry is in the
 * whitelist of `api-client`. Everything else that can go wrong is the middleware's,
 * which is why there is no `try/catch`.
 */
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import {
  parseRequestBody,
  useSetProductReportStatusMutation,
} from "@nutrevo/api-client";
import {
  CLOSED_PRODUCT_REPORT_STATUSES,
  UpdateProductReportStatusRequestSchema,
  type ProductReportTransition,
  type UpdateProductReportStatusRequest,
} from "@nutrevo/contracts";
import { applyValidationProblem } from "../forms/applyValidationProblem.js";
import { snapshotFormState } from "../forms/formStateSnapshot.js";
import { contractResolver } from "../forms/contractResolver.js";

export interface ProductReportDecisionFormOptions {
  onDone?: () => void;
}

/** The two transitions that close a report, in the contract's order. */
export const CLOSING_PRODUCT_REPORT_TRANSITIONS =
  CLOSED_PRODUCT_REPORT_STATUSES as readonly ProductReportTransition[];

/** The body the generated endpoint takes, read off the endpoint itself. */
type SetProductReportStatusApiBody = Parameters<
  ReturnType<typeof useSetProductReportStatusMutation>[0]
>[0]["updateProductReportStatusRequest"];

export function useProductReportDecisionForm(
  reportId: string,
  options: ProductReportDecisionFormOptions = {},
) {
  const [setProductReportStatus, { isLoading }] =
    useSetProductReportStatusMutation();

  const { control, handleSubmit, formState, setError, setValue, reset } =
    useForm<UpdateProductReportStatusRequest>({
      resolver: contractResolver(UpdateProductReportStatusRequestSchema),
      mode: "onBlur",
      defaultValues: { status: "resolved", note: "" },
    });

  /*
   * Which of the two closures is being written. It is a value of the request —
   * unlike the radio of `useReviewEditForm` — so the form holds it with
   * `setValue` and hands a setter that keeps the two in step: a screen that set
   * the field and its own `useState` separately would be the usual two truths.
   */
  const [transition, setTransitionState] =
    useState<ProductReportTransition>("resolved");

  const setTransition = useCallback(
    (next: ProductReportTransition) => {
      setTransitionState(next);
      setValue("status", next, { shouldValidate: formState.isSubmitted });
    },
    [setValue, formState.isSubmitted],
  );

  const onSubmit = handleSubmit(async (values) => {
    const body = parseRequestBody<SetProductReportStatusApiBody>(
      UpdateProductReportStatusRequestSchema,
      values,
    );

    const result = await setProductReportStatus({
      reportId,
      updateProductReportStatusRequest: body,
    });

    if ("error" in result) {
      applyValidationProblem("setProductReportStatus", result.error, setError);
      return;
    }

    reset();
    setTransitionState("resolved");
    options.onDone?.();
  });

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    /** Which closure is open, and the way to switch it. Keys, never words. */
    transition,
    setTransition,
    transitionOptions: CLOSING_PRODUCT_REPORT_TRANSITIONS,
    reset,
    isSubmitting: isLoading,
  };
}

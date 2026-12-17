/**
 * «Questo prodotto è sbagliato» — reporting a product from its sheet.
 *
 * It is **not** `useReviewEditForm`, and the two are kept apart the way the
 * contracts keep `ProductReport` apart from `ReviewEdit`: a proposal carries the
 * very fields it would change to an *evaluation*, a report proposes nothing and
 * leaves a sentence about the *product*. Folding them together would mean one
 * form with half its fields always empty.
 *
 * Two outcomes, and the second one is why this hook exists rather than a bare
 * mutation:
 *
 *  - `sent` — the report arrived. The screen says somebody will read it, and
 *    **not** that the product will be corrected: it may well not be. That rule is
 *    `CLAUDE.md`'s «non dire mai all'utente una cosa che non è successa», applied
 *    to the future, and it is kept in the words of `@nutrevo/i18n`; what the hook
 *    guarantees is only that it hands back the outcome and never a promise.
 *  - `alreadyReported` — a `409 product_report_limit_reached`: this person already
 *    has an open report on this product. It is whitelisted, so the middleware
 *    keeps quiet and the screen says it instead. It is not a failure.
 *
 * Anything else that can go wrong is the middleware's, which is why there is no
 * `try/catch`.
 */
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import {
  normalizeApiError,
  parseRequestBody,
  useReportProductMutation,
} from "@nutrevo/api-client";
import {
  CreateProductReportRequestSchema,
  type CreateProductReportRequest,
} from "@nutrevo/contracts";
import { applyValidationProblem } from "../forms/applyValidationProblem.js";
import { snapshotFormState } from "../forms/formStateSnapshot.js";
import { contractResolver } from "../forms/contractResolver.js";

/** Where the report got to. A key, never a sentence. */
export type ProductReportOutcome = "idle" | "sent" | "alreadyReported";

export interface ProductReportFormOptions {
  onSent?: () => void;
}

/** The body the generated endpoint takes, read off the endpoint itself. */
type ReportProductApiBody = Parameters<
  ReturnType<typeof useReportProductMutation>[0]
>[0]["createProductReportRequest"];

export function useProductReportForm(
  productId: string,
  options: ProductReportFormOptions = {},
) {
  const [reportProduct, { isLoading }] = useReportProductMutation();
  const [outcome, setOutcome] = useState<ProductReportOutcome>("idle");

  const { control, handleSubmit, formState, setError, reset } =
    useForm<CreateProductReportRequest>({
      resolver: contractResolver(CreateProductReportRequestSchema),
      mode: "onBlur",
      defaultValues: { comment: "" },
    });

  const onSubmit = handleSubmit(async (values) => {
    const body = parseRequestBody<ReportProductApiBody>(
      CreateProductReportRequestSchema,
      values,
    );

    const result = await reportProduct({
      productId,
      createProductReportRequest: body,
    });

    if ("error" in result) {
      if (applyValidationProblem("reportProduct", result.error, setError)) {
        return;
      }
      // The one other error this form answers for itself. Read with the same
      // `normalizeApiError` the middleware and the whitelist use: a second
      // parser here could disagree with the one that let this through.
      const problem = normalizeApiError("reportProduct", result.error);
      if (
        problem.status === 409 &&
        problem.code === "product_report_limit_reached"
      ) {
        setOutcome("alreadyReported");
      }
      return;
    }

    reset();
    setOutcome("sent");
    options.onSent?.();
  });

  /** Back to an empty form, for a dialog that is opened a second time. */
  const restart = useCallback(() => {
    reset();
    setOutcome("idle");
  }, [reset]);

  return {
    control,
    handleSubmit,
    formState: snapshotFormState(formState),
    onSubmit,
    outcome,
    restart,
    isSubmitting: isLoading,
  };
}

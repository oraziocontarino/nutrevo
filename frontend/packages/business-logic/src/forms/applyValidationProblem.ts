/**
 * A `422` from the server, poured back into the form it came from.
 *
 * `ValidationProblem.issues` carries a dotted `path` for every field at fault —
 * `changes.0.rationale` — which is exactly the string `setError` wants, so the message
 * lands under the input the user is looking at instead of in a banner far away from it.
 *
 * The body is read with `normalizeApiError`, the same function the middleware uses: a
 * second parser here could disagree with the one the whitelist matched on, and then a
 * `422` would be swallowed by one and shown by the other.
 *
 * For any of this to reach the form at all, the `422` of that endpoint **must** be in
 * the whitelist of `api-client` with its reason. Without the entry the middleware
 * shows a generic warning and the fields stay clean: it is the commonest symptom.
 */
import { normalizeApiError } from "@nutrevo/api-client";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

/**
 * Puts each issue under its field.
 *
 * @param endpoint the `operationId`, which is what the whitelist matches on
 * @returns whether this was a validation problem and the form took it
 */
export function applyValidationProblem<TFieldValues extends FieldValues>(
  endpoint: string,
  error: unknown,
  setError: UseFormSetError<TFieldValues>,
): boolean {
  const problem = normalizeApiError(endpoint, error);

  if (
    problem.status !== 422 ||
    problem.code !== "validation_failed" ||
    problem.issues === undefined
  ) {
    return false;
  }

  for (const issue of problem.issues) {
    if (issue.path === "") {
      // The whole body is at fault, not one field: `root` is where react-hook-form
      // keeps an error that belongs to no input.
      setError("root", { type: issue.code, message: issue.message });
      continue;
    }
    // The contract types `path` as the dotted path of a field of this very request,
    // which is what `Path<TFieldValues>` spells; the check above is the guard.
    setError(issue.path as Path<TFieldValues>, {
      type: issue.code,
      message: issue.message,
    });
  }

  return true;
}

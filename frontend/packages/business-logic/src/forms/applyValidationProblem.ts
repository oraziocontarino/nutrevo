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
 * **The words are not the server's.** The issue carries a `key` and its bounds; the
 * sentence is the app's, exactly as it is for an error the browser caught on its own.
 * `debugMessage` travels too and is never read here: it is English, and it is for a
 * log. A key the client does not know becomes `value.invalid`, an Italian sentence
 * that says little — which beats an English one that says more.
 *
 * For any of this to reach the form at all, the `422` of that endpoint **must** be in
 * the whitelist of `api-client` with its reason. Without the entry the middleware
 * shows a generic warning and the fields stay clean: it is the commonest symptom.
 */
import { normalizeApiError } from "@nutrevo/api-client";
import { isValidationMessageKey } from "@nutrevo/contracts";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { encodeValidationMessage } from "./validationMessageCodec.js";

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
    // The server went through `validationMessageOf` already, so the key is the
    // decision and this only packs it the way `fieldMessageOf` reads it back. A key
    // this client does not know — an older app against a newer server — is already
    // a key this client has never heard of, and the guard turns it into
    // `value.invalid`: a generic Italian sentence, never the English of
    // `debugMessage`. The contract types `key` as a string for exactly this.
    const message = encodeValidationMessage(
      isValidationMessageKey(issue.key)
        ? { key: issue.key, params: issue.params }
        : { key: "value.invalid", params: {} },
    );

    if (issue.path === "") {
      // The whole body is at fault, not one field: `root` is where react-hook-form
      // keeps an error that belongs to no input.
      setError("root", { type: issue.code, message });
      continue;
    }
    // The contract types `path` as the dotted path of a field of this very request,
    // which is what `Path<TFieldValues>` spells; the check above is the guard.
    setError(issue.path as Path<TFieldValues>, { type: issue.code, message });
  }

  return true;
}

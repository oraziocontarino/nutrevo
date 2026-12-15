/**
 * Where the message under a field comes from.
 *
 * Two sources, and the order between them is a decision, not a detail: what the Zod
 * schema of the contract said comes first, because it was written about that very
 * field; when the error carries no words — which is the case of an error poured in
 * from a `422`, or of the wrong credentials, where `applyValidationProblem` puts the
 * `ProblemCode` in `type` — the code is what the app has to turn into a sentence.
 *
 * This returns the source, never the sentence: deciding is shared, wording is not.
 */
import { ProblemCodeSchema, type ProblemCode } from "@nutrevo/contracts";

/** What to show under a field: words already written, or a key to translate. */
export type FieldMessage =
  | { readonly kind: "message"; readonly message: string }
  | { readonly kind: "problemCode"; readonly code: ProblemCode };

/**
 * The source of a field's message, or nothing when there is nothing to say.
 *
 * The shape of the argument is react-hook-form's `FieldError` seen from the outside:
 * only `message` and `type` are read, so this stays usable from both apps without
 * either of them naming the library's types.
 */
export function fieldMessageOf(
  error: { message?: string | undefined; type?: string | number } | undefined,
): FieldMessage | undefined {
  if (error === undefined) {
    return undefined;
  }
  if (error.message !== undefined && error.message !== "") {
    return { kind: "message", message: error.message };
  }
  const code = ProblemCodeSchema.safeParse(error.type);
  return code.success ? { kind: "problemCode", code: code.data } : undefined;
}

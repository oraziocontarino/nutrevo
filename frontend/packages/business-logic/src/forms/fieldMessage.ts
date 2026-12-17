/**
 * Where the message under a field comes from — **the one point** both roads meet at.
 *
 * Two roads lead to a field being wrong, and they must not end in two different
 * sentences: the schema refused the value in the browser (`contractResolver`), or
 * the server refused it and said so in a `422` (`applyValidationProblem`). Both put
 * the same thing in react-hook-form's `FieldError`: an **encoded key** in `message`
 * and the machine readable reason in `type`. This reads it back.
 *
 * Why the key travels inside `message` at all: `FieldError` is react-hook-form's own
 * type and holds strings, so a key with its parameters is encoded into one
 * (`validationMessageCodec`). The encoding is written and read here and nowhere
 * else, which is the point.
 *
 * This returns the source, never the sentence: deciding is shared, wording is not —
 * `business-logic` does not know Italian and must not learn it.
 */
import {
  ProblemCodeSchema,
  type ProblemCode,
  type ValidationMessageKey,
  type ValidationMessageParams,
} from "@nutrevo/contracts";
import { decodeValidationMessage } from "./validationMessageCodec.js";

/** What to show under a field: a validation key to word, or a problem code. */
export type FieldMessage =
  | {
      readonly kind: "validation";
      readonly key: ValidationMessageKey;
      readonly params: ValidationMessageParams;
    }
  | { readonly kind: "problemCode"; readonly code: ProblemCode };

/**
 * The source of a field's message, or nothing when there is nothing to say.
 *
 * The shape of the argument is react-hook-form's `FieldError` seen from the outside:
 * only `message` and `type` are read, so this stays usable from both apps without
 * either of them naming the library's types.
 *
 * A `message` nobody can decode is **not** shown: it would be English. It becomes
 * `value.invalid`, which is a poor sentence in Italian and that is the lesser of the
 * two faults.
 */
export function fieldMessageOf(
  error: { message?: string | undefined; type?: string | number } | undefined,
): FieldMessage | undefined {
  if (error === undefined) {
    return undefined;
  }

  if (error.message !== undefined && error.message !== "") {
    const decoded = decodeValidationMessage(error.message);
    return { kind: "validation", key: decoded.key, params: decoded.params };
  }

  const code = ProblemCodeSchema.safeParse(error.type);
  return code.success ? { kind: "problemCode", code: code.data } : undefined;
}

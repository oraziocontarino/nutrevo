/**
 * The resolver every form of Nutrevo uses, in place of `zodResolver`.
 *
 * `zodResolver` hands react-hook-form the **sentence Zod wrote**, which is English
 * and is the bug this file closes. The issue itself carries far more than its
 * sentence — `code`, `origin`, `format`, the bound — and that is what names a
 * message: `validationMessageOf` of the contract turns an issue into a key, the
 * codec packs it into the one string a `FieldError` can hold, and the app words it.
 *
 * The same `validationMessageOf` is used by the backend to fill the `422`, so a
 * rule broken on the two sides cannot come out as two different sentences.
 */
import { validationMessageOf, type z } from "@nutrevo/contracts";
import type {
  FieldErrors,
  FieldValues,
  ResolverOptions,
  ResolverResult,
} from "react-hook-form";
import { encodeValidationMessage } from "./validationMessageCodec.js";

/** What one field of the error tree holds. */
interface ResolvedFieldError {
  type: string;
  message: string;
}

/** A node of the error tree being built: fields, or deeper nodes. */
type ErrorTree = Record<string, unknown>;

/**
 * Puts a field error at its dotted path, making the nodes on the way.
 *
 * The **first** issue of a field wins, which is react-hook-form's own rule with
 * `criteriaMode: "firstError"`: a field with three complaints shows one.
 */
function placeAt(
  tree: ErrorTree,
  path: readonly PropertyKey[],
  error: ResolvedFieldError,
): void {
  let node = tree;
  for (const segment of path.slice(0, -1)) {
    const name = String(segment);
    const next = node[name];
    if (typeof next !== "object" || next === null) {
      const created: ErrorTree = {};
      node[name] = created;
      node = created;
      continue;
    }
    node = next as ErrorTree;
  }

  const last = String(path[path.length - 1]);
  if (node[last] === undefined) {
    node[last] = error;
  }
}

/**
 * What `contractResolver` gives back.
 *
 * It is react-hook-form's `Resolver` with **one** difference: the values come in as
 * any `FieldValues`, not as `TFieldValues`. A couple of forms validate a draft that
 * is not what the fields hold — the draft of a new product is assembled before it
 * is checked — and they wrap this resolver to do it. Widening the argument is what
 * lets them, and it costs nothing: the schema is the only thing that reads it.
 */
export type ContractResolver<
  TFieldValues extends FieldValues,
  TContext,
  TTransformedValues,
> = (
  values: FieldValues,
  context: TContext | undefined,
  options: ResolverOptions<TFieldValues>,
) => Promise<ResolverResult<TFieldValues, TTransformedValues>>;

/**
 * A resolver that speaks in keys.
 *
 * @param schema the schema of `@nutrevo/contracts`, or a form schema built on one
 */
export function contractResolver<
  TFieldValues extends FieldValues,
  TContext = unknown,
  TTransformedValues = TFieldValues,
>(
  schema: z.ZodType,
): ContractResolver<TFieldValues, TContext, TTransformedValues> {
  return async (values) => {
    const result = await schema.safeParseAsync(values);

    if (result.success) {
      return { values: result.data as TTransformedValues, errors: {} };
    }

    const errors: ErrorTree = {};
    for (const issue of result.error.issues) {
      const message = encodeValidationMessage(validationMessageOf(issue));
      const error: ResolvedFieldError = { type: issue.code, message };
      // An issue about the whole body belongs to no input: `root` is where
      // react-hook-form keeps one, and it is where `applyValidationProblem` puts
      // the server's twin of this very case.
      placeAt(errors, issue.path.length === 0 ? ["root"] : issue.path, error);
    }

    // The tree was built from the issues of this very schema, so every path in it
    // is a path of the values: that is what `FieldErrors` spells, and no structural
    // check can say it, because the paths are strings until the schema is read. The
    // guard is `placeAt`, which writes nothing else.
    return { values: {}, errors: errors as FieldErrors<TFieldValues> };
  };
}

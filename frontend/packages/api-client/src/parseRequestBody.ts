/**
 * The one honest way to hand a form's values to a generated endpoint.
 *
 * **Why this exists.** The request types in `generated/` and the `z.infer` of the
 * schema in `@nutrevo/contracts` describe the same body, but they do not spell an
 * optional field the same way. react-hook-form widens a nested optional — a
 * `percentage?: number` inside a repeated field — to `percentage?: number | undefined`,
 * while the generated type leaves it simply optional; with
 * `exactOptionalPropertyTypes` on, TypeScript tells the two apart and refuses the
 * assignment. The divergence is a spelling, not a difference of shape, so the way out
 * is an assertion — but an assertion on its own is a promise nobody checked.
 *
 * So the assertion lives here, behind a `parse` that cannot be skipped: the schema is
 * an argument, not an option. A body the contract refuses throws before it reaches the
 * network, which is what makes the cast truthful. Copying the cast without the parse is
 * no longer possible, because there is nothing to copy: hooks call this.
 *
 * ```ts
 * const body = parseRequestBody<SubmitReviewEditApiBody>(
 *   SubmitReviewEditRequestSchema,
 *   values,
 * );
 * ```
 *
 * `parse` keeps an absent optional field absent — it does not invent a `undefined`
 * key — which is precisely what the generated type wants.
 */
import type { ZodType } from "zod";

/**
 * Validates `value` with `schema` and returns it typed as the endpoint's body.
 *
 * `TBody` is given explicitly: it is the request type read off the generated mutation,
 * and it is the only thing the caller knows that this function cannot. Throws a
 * `ZodError` when `value` does not satisfy the schema — the throw is the point.
 */
export function parseRequestBody<TBody>(
  schema: ZodType,
  value: unknown,
): TBody {
  return schema.parse(value) as TBody;
}

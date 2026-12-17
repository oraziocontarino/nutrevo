/**
 * The error body of the API: RFC 9457, `application/problem+json`.
 *
 * It is the real `Problem` of the contract, because that is what the error middleware
 * and its whitelist read: they match on `status` and `code`, never on the text. A body
 * of any other shape makes nothing happen at all, which is the classic way to write a
 * test that proves the opposite of what it says.
 */
import {
  ProblemSchema,
  problemTypeOf,
  type Problem,
  type ProblemCode,
  type ValidationIssue,
  type ValidationProblem,
} from "@nutrevo/contracts";

/** The short summary of each code, as the backend words it. Text, never matched on. */
const TITLES: Readonly<Partial<Record<ProblemCode, string>>> = {
  validation_failed: "Invalid request body",
  unauthorized: "Authentication required",
  forbidden: "Not allowed",
  invalid_credentials: "Invalid credentials",
  session_expired: "Session expired",
  not_found: "Not found",
  product_not_found: "Product not found",
  evaluation_not_found: "Evaluation not found",
  lookup_not_found: "Lookup not found",
  lookup_expired: "Lookup expired",
  review_edit_not_found: "Review edit not found",
  review_edit_not_pending: "Review edit already decided",
  ranking_not_found: "Ranking not found",
  favorite_already_exists: "Already a favourite",
  history_entry_not_found: "History entry not found",
  pet_not_found: "Pet not found",
  conflict: "Conflict",
  duplicate_product: "Duplicate product",
  rate_limited: "Too many requests",
  payload_too_large: "Payload too large",
  ai_unavailable: "The AI provider is unavailable",
  ai_invalid_response: "The AI answered something unexpected",
  backend_unavailable: "The service is unavailable",
  internal_error: "Unexpected error",
};

export type ProblemOverrides = Partial<Problem> & { code?: ProblemCode };

/** A `Problem`, valid by default, with the `status` and the `code` that matter. */
export function aProblem(overrides: ProblemOverrides = {}): Problem {
  const code: ProblemCode = overrides.code ?? "internal_error";
  return {
    type: problemTypeOf(code),
    title: TITLES[code] ?? "Unexpected error",
    status: 500,
    code,
    traceId: "e2e-trace",
    ...overrides,
  };
}

/** The 422 of a form: a `Problem` that also says which fields are wrong. */
export function aValidationProblem(
  issues: readonly ValidationIssue[],
  overrides: ProblemOverrides = {},
): ValidationProblem {
  return {
    ...aProblem({ code: "validation_failed", status: 422, ...overrides }),
    code: "validation_failed",
    issues: [...issues],
  };
}

/** The schema an error body is checked against, like every other mock body. */
export const ProblemResponseSchema = ProblemSchema;

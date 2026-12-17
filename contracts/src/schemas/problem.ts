/**
 * The one shape every error of the API takes: RFC 9457 `application/problem+json`.
 *
 * `code` is what the frontend reads — the error middleware and its whitelist match on
 * it, never on `title` or `detail`, which are text and may change. A new domain error
 * means a new `code` here and a new row in `docs/tech/API.md`.
 */
import {
  ValidationMessageParamsSchema,
  type ValidationMessage,
  type ValidationMessageKey,
} from "../domain/validationMessage.js";
import { z } from "./common.js";

/**
 * Every error the API can answer with, in `snake_case`. The list is closed: a code that
 * is emitted but missing here fails validation in the frontend exactly when the server
 * is already in trouble.
 *
 * Three of them are also written by nginx at the edge, without the backend being
 * reached at all: `backend_unavailable`, `rate_limited` and `payload_too_large`.
 *
 * Adding one is harmless; removing or renaming one breaks the clients that match on it.
 */
export const PROBLEM_CODES = [
  "validation_failed",
  "unauthorized",
  "forbidden",
  "invalid_credentials",
  "session_expired",
  "email_taken",
  "reset_token_invalid",
  "reset_token_expired",
  "wrong_password",
  "oauth_state_invalid",
  "oauth_provider_unavailable",
  "oauth_provider_not_enabled",
  "not_found",
  "product_not_found",
  "evaluation_not_found",
  "lookup_not_found",
  "lookup_expired",
  "review_edit_not_found",
  "review_edit_not_pending",
  "product_report_not_found",
  "product_report_not_open",
  "product_report_limit_reached",
  "ranking_not_found",
  "favorite_already_exists",
  "history_entry_not_found",
  "pet_not_found",
  "conflict",
  "duplicate_product",
  "rate_limited",
  "payload_too_large",
  "ai_unavailable",
  "ai_invalid_response",
  "backend_unavailable",
  "internal_error",
] as const;

export const ProblemCodeSchema = z.enum(PROBLEM_CODES).openapi("ProblemCode", {
  description:
    "Stable machine readable error code. This is what clients match on.",
  example: "product_not_found",
});

export type ProblemCode = z.infer<typeof ProblemCodeSchema>;

/**
 * The codes as values, for whoever raises them: `ProblemCodes.product_not_found`.
 * Reading a code from here instead of writing the string keeps the typo at compile time.
 */
export const ProblemCodes = ProblemCodeSchema.enum;

/** The base of every `type` URI the API answers with. */
export const PROBLEM_TYPE_BASE = "https://nutrevo.local/problems/";

/** The `type` URI of a code. */
export function problemTypeOf(code: ProblemCode): string {
  return `${PROBLEM_TYPE_BASE}${code}`;
}

/**
 * An error, RFC 9457. Served as `application/problem+json`, never as
 * `application/json`.
 */
export const ProblemSchema = z
  .object({
    type: z
      .string()
      .min(1)
      .openapi({
        description: "URI reference that identifies the problem type",
        example: `${PROBLEM_TYPE_BASE}product_not_found`,
      }),
    title: z.string().min(1).openapi({
      description: "Short, human readable summary of the problem type",
      example: "Product not found",
    }),
    status: z.number().int().min(100).max(599).openapi({
      description: "The HTTP status code, repeated inside the body",
      example: 404,
    }),
    code: ProblemCodeSchema,
    detail: z.string().optional().openapi({
      description:
        "Human readable explanation of this one occurrence. Never holds internal messages, exceptions or stack traces.",
      example: "No product with this identifier is in the catalogue",
    }),
    instance: z.string().optional().openapi({
      description: "URI reference of the occurrence, usually the request path",
      example: "/api/products/6710f2b1c8a4e2b9d1f0a3c7",
    }),
    traceId: z.string().optional().openapi({
      description: "Identifier of the request, to find it again in the logs",
      example: "7b1c8a4e2b9d1f0a",
    }),
  })
  .openapi("Problem");

export type Problem = z.infer<typeof ProblemSchema>;

/**
 * One field the request got wrong.
 *
 * `path` is the dotted path inside the body, the very string a form hands to
 * `setError`: `recipe.ingredients.0.name`.
 *
 * **The sentence is not here.** `key` and `params` are what the client turns into
 * Italian; `debugMessage` is Zod's English and belongs to a log. A server that wrote
 * the words would decide the language of every client it has, which is the very
 * thing «mai testo tradotto in un contratto» forbids — and for a year the validation
 * messages walked through that side door.
 */
export const ValidationIssueSchema = z
  .object({
    path: z.string().openapi({
      description:
        "Dotted path of the field at fault, empty when the whole body is at fault. This is what a form passes to `setError`.",
      example: "recipe.ingredients.0.name",
    }),
    code: z.string().min(1).openapi({
      description:
        "Machine readable reason: the Zod issue code or a domain rule",
      example: "too_small",
    }),
    // A string and **not** the closed enum, on purpose: a server newer than the
    // client talking to it would send a key this client has never heard of, and a
    // closed enum would make the whole `422` fail to parse — the field would stay
    // clean and the person would never learn why. As a string the unknown key
    // reaches the client, which words it as a generic Italian sentence.
    //
    // What is lost in the schema is put back by `validationIssue` below: whoever
    // raises an issue on the server writes a `ValidationMessageKey` and the
    // compiler checks the spelling.
    key: z.string().min(1).openapi({
      description:
        "Stable key of the message to show under the field, from `VALIDATION_MESSAGE_KEYS`. The sentence is the client's. A key the client does not know becomes a generic one.",
      example: "string.tooShort",
    }),
    params: ValidationMessageParamsSchema.openapi({
      description:
        "What fills the sentence in: the bound the value missed, when the message says it",
      example: { minimum: 1 },
    }),
    debugMessage: z.string().min(1).openapi({
      description:
        "English, written by Zod, for a log and for a developer. NEVER shown to a person: the sentence comes from `key` through the dictionary of the client.",
      example: "Too small: expected string to have >=1 characters",
    }),
  })
  .openapi("ValidationIssue");

export type ValidationIssue = z.infer<typeof ValidationIssueSchema>;

/**
 * The 422 of a request that does not pass validation: a `Problem` that also says which
 * fields are wrong, so a form can place each message under its own input.
 */
export const ValidationProblemSchema = ProblemSchema.extend({
  code: z.literal("validation_failed"),
  issues: z.array(ValidationIssueSchema).min(1),
}).openapi("ValidationProblem");

export type ValidationProblem = z.infer<typeof ValidationProblemSchema>;

/**
 * One refused field, with its key checked at compile time.
 *
 * `ValidationIssueSchema` types `key` as a string so that an unknown key does not
 * take the whole `422` down on an older client. That leniency is for whoever
 * **reads** an issue; whoever **writes** one goes through here and spells a
 * `ValidationMessageKey` or does not compile.
 */
export function validationIssue(issue: {
  readonly path: string;
  readonly code: string;
  readonly key: ValidationMessageKey;
  readonly params?: ValidationMessage["params"];
  /** Zod's English, for the log. Never shown to a person. */
  readonly debugMessage: string;
}): ValidationIssue {
  return {
    path: issue.path,
    code: issue.code,
    key: issue.key,
    params: issue.params ?? {},
    debugMessage: issue.debugMessage,
  };
}

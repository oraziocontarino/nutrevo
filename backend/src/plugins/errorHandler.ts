/**
 * The one exit every error of the API takes: `application/problem+json`, RFC 9457.
 *
 * Three rules this file exists to keep:
 *  - a route never invents an error string. It throws an `AppError` carrying a `code`
 *    of `ProblemCodeSchema`, and the shape of the answer is decided here;
 *  - a Zod validation failure becomes a `422 validation_failed` with `issues[]`, whose
 *    `path` is the dotted path of the field. That string is handed straight to
 *    `setError` by the form on the other side, so it has to be exact;
 *  - anything unforeseen becomes a `500 internal_error`. The stack goes to the log
 *    with the `traceId`, never to the client.
 */
import { randomBytes } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  ProblemCodeSchema,
  problemTypeOf,
  type Problem,
  type ProblemCode,
  validationIssue,
  validationMessageOf,
  type ValidationIssue,
  type ValidationProblem,
} from "@nutrevo/contracts";
import {
  hasZodFastifySchemaValidationErrors,
  isResponseSerializationError,
} from "fastify-type-provider-zod";

/** Errors are served with this media type, never with `application/json`. */
export const PROBLEM_MEDIA_TYPE = "application/problem+json";

/**
 * The short, human readable summary of a problem type. English, like the rest of the
 * code: it is a developer facing label, and the interface shows its own sentence,
 * matched on `code`.
 */
const PROBLEM_TITLES: Readonly<Record<ProblemCode, string>> = {
  validation_failed: "The request does not pass validation",
  unauthorized: "Authentication is required",
  forbidden: "The user is not allowed to do this",
  invalid_credentials: "Email and password do not match",
  session_expired: "The session is over",
  email_taken: "That address is already registered",
  reset_token_invalid: "The reset token is not usable",
  reset_token_expired: "The reset token has expired",
  wrong_password: "The current password is not right",
  oauth_state_invalid: "The sign in could not be matched to its request",
  oauth_provider_unavailable: "The identity provider cannot be reached",
  oauth_provider_not_enabled: "That identity provider is not configured",
  not_found: "Not found",
  product_not_found: "Product not found",
  evaluation_not_found: "Evaluation not found",
  lookup_not_found: "Lookup not found",
  lookup_expired: "The lookup has expired",
  review_edit_not_found: "Review edit not found",
  review_edit_not_pending: "The review edit has already been decided",
  product_report_not_found: "Report not found",
  product_report_not_open: "The report has already been decided",
  product_report_limit_reached:
    "There is already an open report on this product from this person",
  ranking_not_found: "Ranking not found",
  favorite_already_exists: "The product is already a favourite",
  history_entry_not_found: "History entry not found",
  pet_not_found: "Pet not found",
  conflict: "Conflict",
  duplicate_product: "The product is already in the catalogue",
  rate_limited: "Too many requests",
  payload_too_large: "The body is too large",
  ai_unavailable: "The AI provider cannot be reached",
  ai_invalid_response: "The AI answered something unusable",
  backend_unavailable: "The service cannot serve requests",
  internal_error: "Unexpected failure",
};

/** The HTTP status each code is answered with, as `docs/tech/API.md` lists them. */
const PROBLEM_STATUSES: Readonly<Record<ProblemCode, number>> = {
  validation_failed: 422,
  unauthorized: 401,
  forbidden: 403,
  invalid_credentials: 401,
  session_expired: 401,
  email_taken: 409,
  reset_token_invalid: 400,
  reset_token_expired: 410,
  wrong_password: 422,
  oauth_state_invalid: 400,
  oauth_provider_unavailable: 502,
  oauth_provider_not_enabled: 404,
  not_found: 404,
  product_not_found: 404,
  evaluation_not_found: 404,
  lookup_not_found: 404,
  lookup_expired: 410,
  review_edit_not_found: 404,
  review_edit_not_pending: 409,
  product_report_not_found: 404,
  product_report_not_open: 409,
  product_report_limit_reached: 409,
  ranking_not_found: 404,
  favorite_already_exists: 409,
  history_entry_not_found: 404,
  pet_not_found: 404,
  conflict: 409,
  duplicate_product: 409,
  rate_limited: 429,
  payload_too_large: 413,
  ai_unavailable: 503,
  ai_invalid_response: 502,
  backend_unavailable: 503,
  internal_error: 500,
};

/** The status that belongs to a code. */
export function statusForCode(code: ProblemCode): number {
  return PROBLEM_STATUSES[code];
}

/** The title that belongs to a code. */
export function titleForCode(code: ProblemCode): string {
  return PROBLEM_TITLES[code];
}

/** What can be said about one occurrence of a problem. */
export interface AppErrorOptions {
  /** Shown to the user. Never an internal message, a query or a stack. */
  readonly detail?: string;
  /** Overrides the status the code usually carries. Rarely needed. */
  readonly status?: number;
  /** The failure underneath, for the log only. */
  readonly cause?: unknown;
  /**
   * How long the caller is asked to wait, in seconds: becomes a `Retry-After`
   * header. Only a `429` has any business carrying one.
   */
  readonly retryAfterSeconds?: number;
}

/**
 * The only way the service raises an error.
 *
 * `throw new Error("...")` inside a route is a defect: a free string has no `code`,
 * so the frontend cannot match on it and the middleware cannot decide anything.
 */
export class AppError extends Error {
  public override readonly name = "AppError";
  public readonly code: ProblemCode;
  public readonly status: number;
  public readonly detail: string | undefined;
  public readonly retryAfterSeconds: number | undefined;

  constructor(code: ProblemCode, options: AppErrorOptions = {}) {
    super(`${code}: ${options.detail ?? PROBLEM_TITLES[code]}`);
    this.code = code;
    this.status = options.status ?? PROBLEM_STATUSES[code];
    this.detail = options.detail;
    this.retryAfterSeconds = options.retryAfterSeconds;
    if (options.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}

/** Whether a value is one of ours. */
export function isAppError(value: unknown): value is AppError {
  return value instanceof AppError;
}

/**
 * A `422` raised by the service rather than by the schema of a route.
 *
 * Zod covers the shape of a request; a rule like «this redirect is not one the
 * server knows» it cannot. Such a rule still has to come out as a
 * `ValidationProblem` with its `issues`, because that is what the route declares and
 * what the form on the other side reads — a plain `AppError("validation_failed")`
 * would build a body without `issues`, which does not match the schema and would
 * leave the client with a `500` in place of a field message.
 */
export class ValidationError extends AppError {
  public readonly issues: readonly ValidationIssue[];

  constructor(
    issues: readonly ValidationIssue[],
    options: AppErrorOptions = {},
  ) {
    super("validation_failed", options);
    this.issues = issues;
  }
}

/** The product a `409 duplicate_product` points at. */
export interface ExistingProduct {
  readonly id: string;
  readonly brand: string;
  readonly name: string;
  readonly barcode?: string | undefined;
  readonly matchedBy: "barcode" | "name";
}

/**
 * The `409` of cataloguing a product the catalogue already holds.
 *
 * It carries **which product**, because the person who typed fifteen lines is owed
 * more than «conflict»: the client shows the product and offers to open it.
 */
export class DuplicateProductError extends AppError {
  public readonly existing: ExistingProduct;

  constructor(existing: ExistingProduct, options: AppErrorOptions = {}) {
    super("duplicate_product", options);
    this.existing = existing;
  }
}

/** Whether a value is one of those. */
export function isValidationError(value: unknown): value is ValidationError {
  return value instanceof ValidationError;
}

/**
 * The dotted path of a field, from the `instancePath` Fastify carries (`/a/b/0`).
 * An empty path means the whole body is at fault, and stays empty.
 */
export function dottedPathOf(instancePath: string): string {
  return instancePath.replace(/^\//, "").split("/").filter(Boolean).join(".");
}

/** An identifier that ties an answer to a line of the log. */
function newTraceId(): string {
  return randomBytes(8).toString("hex");
}

/** The body of every error answer. */
function problemBody(
  code: ProblemCode,
  status: number,
  request: FastifyRequest,
  traceId: string,
  detail?: string,
): Problem {
  const body: Problem = {
    type: problemTypeOf(code),
    title: PROBLEM_TITLES[code],
    status,
    code,
    instance: request.url,
    traceId,
  };

  return detail === undefined ? body : { ...body, detail };
}

/** A number read off a bag of unknown values, or nothing when it is not one. */
function numberFrom(
  bag: Record<string, unknown>,
  name: string,
): number | undefined {
  const value = bag[name];
  return typeof value === "number" ? value : undefined;
}

/** A string read off a bag of unknown values, or nothing when it is not one. */
function stringFrom(
  bag: Record<string, unknown>,
  name: string,
): string | undefined {
  const value = bag[name];
  return typeof value === "string" ? value : undefined;
}

/**
 * One refused field, with the **key** the client words and the English for the log.
 *
 * Fastify hands the rest of the Zod issue over in `params` — `origin`, `format`,
 * the bound — which is exactly what `validationMessageOf` of the contract reads to
 * name the message. The same function runs in the browser's resolver, so the same
 * rule broken on the two sides cannot give two different sentences.
 */
function validationIssueOf(
  path: string,
  code: string,
  params: Record<string, unknown>,
  debugMessage: string | undefined,
): ValidationIssue {
  const message = validationMessageOf({
    code,
    origin: stringFrom(params, "origin"),
    format: stringFrom(params, "format"),
    expected: stringFrom(params, "expected"),
    minimum: numberFrom(params, "minimum"),
    maximum: numberFrom(params, "maximum"),
    inclusive:
      typeof params["inclusive"] === "boolean"
        ? params["inclusive"]
        : undefined,
    message: debugMessage,
  });

  return validationIssue({
    path,
    code,
    key: message.key,
    params: message.params,
    // Zod's own English. It travels so a log can say what really happened, and no
    // client ever shows it: the words come from `key`.
    debugMessage:
      debugMessage === undefined || debugMessage === ""
        ? "The value is not valid"
        : debugMessage,
  });
}

/** The 422 body, which also says which fields are wrong. */
function validationProblemBody(
  request: FastifyRequest,
  traceId: string,
  issues: ValidationIssue[],
): ValidationProblem {
  return {
    ...problemBody("validation_failed", 422, request, traceId),
    code: "validation_failed",
    issues,
  };
}

/**
 * Whether a thrown value looks like a Fastify error with a status and a code.
 * Written as a guard so the `as` the rest of the file would need is not needed.
 */
function isHttpishError(
  value: unknown,
): value is { statusCode?: number; code?: string; message?: string } {
  return typeof value === "object" && value !== null;
}

/**
 * The errors Fastify raises on its own that have a `code` of ours, so the body size
 * limit and the rate limit do not come out as a generic 500.
 */
function codeForFastifyError(value: unknown): ProblemCode | null {
  if (!isHttpishError(value)) {
    return null;
  }

  switch (value.code) {
    case "FST_ERR_CTP_BODY_TOO_LARGE":
      return "payload_too_large";
    case "FST_ERR_CTP_EMPTY_JSON_BODY":
    case "FST_ERR_CTP_INVALID_MEDIA_TYPE":
    case "FST_ERR_CTP_INVALID_JSON_BODY":
      return "validation_failed";
    default:
      return null;
  }
}

/** The `Problem` and the status a thrown value becomes. */
interface ProblemAnswer {
  readonly status: number;
  readonly body: Problem & { readonly existing?: ExistingProduct };
  /** What goes to the log and nowhere else. */
  readonly logDetail: string | undefined;
  /** Seconds for a `Retry-After` header, when the answer carries one. */
  readonly retryAfterSeconds?: number | undefined;
}

/** Turns anything that was thrown into the answer the client gets. */
export function toProblemAnswer(
  error: unknown,
  request: FastifyRequest,
  traceId: string,
): ProblemAnswer {
  if (hasZodFastifySchemaValidationErrors(error)) {
    const issues: ValidationIssue[] = error.validation.map((issue) =>
      validationIssueOf(
        dottedPathOf(issue.instancePath),
        issue.keyword,
        issue.params,
        issue.message,
      ),
    );

    // A request that fails validation with no issue at all would make an invalid
    // `ValidationProblem`, whose `issues` has at least one entry.
    const safeIssues: ValidationIssue[] =
      issues.length > 0
        ? issues
        : [
            validationIssue({
              path: "",
              code: "invalid_request",
              key: "value.invalid",
              debugMessage: "The request is not valid",
            }),
          ];

    return {
      status: 422,
      body: validationProblemBody(request, traceId, safeIssues),
      logDetail: undefined,
    };
  }

  if (isValidationError(error)) {
    return {
      status: 422,
      body: validationProblemBody(request, traceId, [...error.issues]),
      logDetail: undefined,
    };
  }

  if (error instanceof DuplicateProductError) {
    return {
      status: error.status,
      body: {
        ...problemBody(
          error.code,
          error.status,
          request,
          traceId,
          error.detail,
        ),
        code: "duplicate_product",
        existing: error.existing,
      },
      logDetail: error.message,
    };
  }

  if (isAppError(error)) {
    return {
      status: error.status,
      body: problemBody(
        error.code,
        error.status,
        request,
        traceId,
        error.detail,
      ),
      logDetail: error.message,
      ...(error.retryAfterSeconds === undefined
        ? {}
        : { retryAfterSeconds: error.retryAfterSeconds }),
    };
  }

  // The answer did not match its own schema: that is our bug, and the client must not
  // be told what the shape should have been.
  if (isHttpishError(error) && isResponseSerializationError(error)) {
    return {
      status: 500,
      body: problemBody("internal_error", 500, request, traceId),
      logDetail: "the answer did not match the schema of its route",
    };
  }

  const fastifyCode = codeForFastifyError(error);
  if (fastifyCode !== null) {
    const status = PROBLEM_STATUSES[fastifyCode];
    if (fastifyCode === "validation_failed") {
      return {
        status,
        body: validationProblemBody(request, traceId, [
          validationIssue({
            path: "",
            code: "invalid_body",
            key: "value.invalid",
            debugMessage: "The body is not valid",
          }),
        ]),
        logDetail: undefined,
      };
    }

    return {
      status,
      body: problemBody(fastifyCode, status, request, traceId),
      logDetail: undefined,
    };
  }

  return {
    status: 500,
    body: problemBody("internal_error", 500, request, traceId),
    logDetail: error instanceof Error ? error.message : "unknown failure",
  };
}

/** The 404 of a path the service does not serve at all. */
function notFoundAnswer(request: FastifyRequest): ProblemAnswer {
  const traceId = newTraceId();
  return {
    status: 404,
    body: problemBody("not_found", 404, request, traceId, "No such endpoint"),
    logDetail: undefined,
  };
}

/** Sends a problem, with the media type RFC 9457 asks for. */
function send(reply: FastifyReply, answer: ProblemAnswer): FastifyReply {
  const replying = reply.status(answer.status).type(PROBLEM_MEDIA_TYPE);

  // `Retry-After` is the standard way of saying «not now, but later»: a client that
  // reads it waits instead of hammering, and the body says the same thing in `code`.
  if (answer.retryAfterSeconds !== undefined) {
    replying.header("retry-after", String(answer.retryAfterSeconds));
  }

  return replying.send(answer.body);
}

/**
 * Installs the handler. Registered on the root instance, so it covers every route,
 * the ones that have no schema included.
 */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    const traceId = newTraceId();
    const answer = toProblemAnswer(error, request, traceId);

    const log = {
      traceId,
      code: answer.body.code,
      status: answer.status,
      method: request.method,
      url: request.url,
      detail: answer.logDetail,
    };

    if (answer.status >= 500) {
      // The stack stays here: the client gets the `traceId` and nothing else.
      request.log.error({ ...log, err: error }, "request failed");
    } else {
      request.log.info(log, "request refused");
    }

    return send(reply, answer);
  });

  app.setNotFoundHandler((request, reply) =>
    send(reply, notFoundAnswer(request)),
  );
}

/** Whether a string is one of the codes of the contract. Used by the tests. */
export function isProblemCode(value: string): value is ProblemCode {
  return ProblemCodeSchema.safeParse(value).success;
}

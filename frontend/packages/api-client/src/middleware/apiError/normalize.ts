/**
 * From whatever RTK Query rejected with, to one `AppApiError`.
 *
 * The body is read with the Zod schemas of `@nutrevo/contracts`, never by hand: a body
 * that does not match `Problem` is treated as a body that said nothing, not as a body
 * that said something else. A server in trouble is exactly when a half trusted body does
 * the most damage.
 */
import { ProblemSchema, ValidationProblemSchema } from "@nutrevo/contracts";
import type { ProblemCode, ValidationIssue } from "@nutrevo/contracts";
import type { AppApiError, AppApiErrorKind } from "./types.js";

interface ParsedProblem {
  code: ProblemCode | null;
  title?: string;
  detail?: string;
  traceId?: string;
  issues?: ValidationIssue[];
}

/** Reads the body of an answer as a `Problem`, and as a `ValidationProblem` when it is one. */
function readProblem(body: unknown): ParsedProblem {
  const validation = ValidationProblemSchema.safeParse(body);
  if (validation.success) {
    const { code, title, detail, traceId, issues } = validation.data;
    return {
      code,
      title,
      ...(detail !== undefined && { detail }),
      ...(traceId !== undefined && { traceId }),
      issues,
    };
  }

  const problem = ProblemSchema.safeParse(body);
  if (problem.success) {
    const { code, title, detail, traceId } = problem.data;
    return {
      code,
      title,
      ...(detail !== undefined && { detail }),
      ...(traceId !== undefined && { traceId }),
    };
  }

  return { code: null };
}

/** Builds the error, leaving out the keys nobody filled in. */
function build(
  endpoint: string,
  kind: AppApiErrorKind,
  status: number | null,
  parsed: ParsedProblem,
): AppApiError {
  return {
    endpoint,
    kind,
    status,
    code: parsed.code,
    ...(parsed.title !== undefined && { title: parsed.title }),
    ...(parsed.detail !== undefined && { detail: parsed.detail }),
    ...(parsed.traceId !== undefined && { traceId: parsed.traceId }),
    ...(parsed.issues !== undefined && { issues: parsed.issues }),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/**
 * Turns anything RTK Query rejected with into an `AppApiError`.
 *
 * `endpoint` is the `operationId` of the contract: it is what the whitelist matches on.
 */
export function normalizeApiError(
  endpoint: string,
  error: unknown,
): AppApiError {
  if (!isRecord(error)) {
    return build(endpoint, "unknown", null, { code: null });
  }

  const status = error["status"];

  // The server answered: a `FetchBaseQueryError` with an HTTP status.
  if (typeof status === "number") {
    return build(endpoint, "http", status, readProblem(error["data"]));
  }

  // It never got there, or it took too long.
  if (status === "FETCH_ERROR" || status === "TIMEOUT_ERROR") {
    return build(endpoint, "offline", null, { code: null });
  }

  // It answered, but the body was not what the contract promised.
  if (status === "PARSING_ERROR") {
    const originalStatus = error["originalStatus"];
    return build(
      endpoint,
      "parsing",
      typeof originalStatus === "number" ? originalStatus : null,
      { code: null },
    );
  }

  // `CUSTOM_ERROR`, or a `SerializedError` thrown inside the client.
  const message = error["error"] ?? error["message"];
  return build(endpoint, "unknown", null, {
    code: null,
    ...(typeof message === "string" && { detail: message }),
  });
}

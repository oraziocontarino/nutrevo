/**
 * The one shape every failed request takes once it has passed through `normalize.ts`.
 *
 * Whatever went wrong — the API answered `application/problem+json`, the network was not
 * there, the answer could not be read — the middleware and the whitelist see this and
 * nothing else.
 */
import type { ProblemCode, ValidationIssue } from "@nutrevo/contracts";

/** How far the request got. */
export type AppApiErrorKind =
  /** The server answered, with a status and usually a `problem+json` body. */
  | "http"
  /** The request never reached the server: no network, or it timed out. */
  | "offline"
  /** The server answered, but the body could not be read as the contract says. */
  | "parsing"
  /** Anything else: an error thrown inside the client, a shape nobody expected. */
  | "unknown";

export interface AppApiError {
  /** The `operationId` of the contract, which is also the name of the RTK Query endpoint. */
  endpoint: string;
  kind: AppApiErrorKind;
  /** The HTTP status, or `null` when the request never got an answer. */
  status: number | null;
  /** The stable code of `Problem`, or `null` when the body did not carry one. */
  code: ProblemCode | null;
  /** The `title` the body carried, when it carried one. Text: never matched on. */
  title?: string;
  /** The explanation of this occurrence, when the body carried one. */
  detail?: string;
  /** Identifier of the request, to find it again in the logs. */
  traceId?: string;
  /** The fields a 422 complained about, for the form that shows them. */
  issues?: ValidationIssue[];
}

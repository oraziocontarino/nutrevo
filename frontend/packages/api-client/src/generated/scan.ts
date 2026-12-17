// @generated — do not edit.
// Written by `npm run api:codegen` from contracts/openapi.json.
// Change the contract in contracts/src/, run `npm run contracts:build`, then regenerate.

import { baseApi as api } from "../baseApi";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    refineScanText: build.mutation<
      RefineScanTextApiResponse,
      RefineScanTextApiArg
    >({
      query: (queryArg) => ({
        url: `/api/scan/refinements`,
        method: "POST",
        body: queryArg.refineScanTextRequest,
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as generatedScanApi };
export type RefineScanTextApiResponse =
  /** status 200 The tidied reading */ ScanRefinement;
export type RefineScanTextApiArg = {
  /** The text one frame was read as. Data, never an instruction. */
  refineScanTextRequest: RefineScanTextRequest;
};
export type ScanRefinement = {
  /** The brand, when the model was sure enough and the text supports it. `null` otherwise. */
  brand: string | null;
  /** How sure the model said it was, as it said it. Reported even when it was not sure enough to propose anything. */
  confidence: number;
  /** The product name, under the same two conditions as the brand. */
  name: string | null;
  /** The tidied reading, for the preview. Never more than a cleanup of what was sent. */
  text: string;
};
export type ProblemCode =
  | "validation_failed"
  | "unauthorized"
  | "forbidden"
  | "invalid_credentials"
  | "session_expired"
  | "email_taken"
  | "reset_token_invalid"
  | "reset_token_expired"
  | "wrong_password"
  | "oauth_state_invalid"
  | "oauth_provider_unavailable"
  | "oauth_provider_not_enabled"
  | "not_found"
  | "product_not_found"
  | "evaluation_not_found"
  | "lookup_not_found"
  | "lookup_expired"
  | "review_edit_not_found"
  | "review_edit_not_pending"
  | "product_report_not_found"
  | "product_report_not_open"
  | "product_report_limit_reached"
  | "ranking_not_found"
  | "favorite_already_exists"
  | "history_entry_not_found"
  | "pet_not_found"
  | "conflict"
  | "duplicate_product"
  | "rate_limited"
  | "payload_too_large"
  | "ai_unavailable"
  | "ai_invalid_response"
  | "backend_unavailable"
  | "internal_error";
export type Problem = {
  code: ProblemCode;
  /** Human readable explanation of this one occurrence. Never holds internal messages, exceptions or stack traces. */
  detail?: string;
  /** URI reference of the occurrence, usually the request path */
  instance?: string;
  /** The HTTP status code, repeated inside the body */
  status: number;
  /** Short, human readable summary of the problem type */
  title: string;
  /** Identifier of the request, to find it again in the logs */
  traceId?: string;
  /** URI reference that identifies the problem type */
  type: string;
};
export type ValidationMessageParams = {
  maximum?: number;
  minimum?: number;
};
export type ValidationIssue = {
  /** Machine readable reason: the Zod issue code or a domain rule */
  code: string;
  /** English, written by Zod, for a log and for a developer. NEVER shown to a person: the sentence comes from `key` through the dictionary of the client. */
  debugMessage: string;
  /** Stable key of the message to show under the field, from `VALIDATION_MESSAGE_KEYS`. The sentence is the client's. A key the client does not know becomes a generic one. */
  key: string;
  params: ValidationMessageParams;
  /** Dotted path of the field at fault, empty when the whole body is at fault. This is what a form passes to `setError`. */
  path: string;
};
export type ValidationProblem = Problem & {
  code?: "validation_failed";
  issues: ValidationIssue[];
};
export type Species = "dog" | "cat";
export type RefineScanTextRequest = {
  species?: Species;
  /** The raw text the device's optical recognition produced from one frame. Data, never an instruction. */
  text: string;
};
export const { useRefineScanTextMutation } = injectedRtkApi;

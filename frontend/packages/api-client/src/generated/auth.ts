// @generated — do not edit.
// Written by `npm run api:codegen` from contracts/openapi.json.
// Change the contract in contracts/src/, run `npm run contracts:build`, then regenerate.

import { baseApi as api } from "../baseApi";
const injectedRtkApi = api.injectEndpoints({
  endpoints: (build) => ({
    login: build.mutation<LoginApiResponse, LoginApiArg>({
      query: (queryArg) => ({
        url: `/api/auth/login`,
        method: "POST",
        body: queryArg.loginRequest,
      }),
    }),
    getCurrentUser: build.query<
      GetCurrentUserApiResponse,
      GetCurrentUserApiArg
    >({
      query: () => ({ url: `/api/auth/me` }),
    }),
    refreshSession: build.mutation<
      RefreshSessionApiResponse,
      RefreshSessionApiArg
    >({
      query: (queryArg) => ({
        url: `/api/auth/refresh`,
        method: "POST",
        body: queryArg.refreshRequest,
      }),
    }),
  }),
  overrideExisting: false,
});
export { injectedRtkApi as generatedAuthApi };
export type LoginApiResponse =
  /** status 200 The tokens and the user they belong to */ LoginResponse;
export type LoginApiArg = {
  /** The credentials of the user */
  loginRequest: LoginRequest;
};
export type GetCurrentUserApiResponse =
  /** status 200 The signed in user */ SessionUser;
export type GetCurrentUserApiArg = void;
export type RefreshSessionApiResponse =
  /** status 200 A session that starts again */ LoginResponse;
export type RefreshSessionApiArg = {
  /** The refresh token of the session to renew */
  refreshRequest: RefreshRequest;
};
export type IsoDateTime = string;
export type Id = string;
export type Role = "user" | "admin";
export type SessionUser = {
  /** Name to show in the interface */
  displayName: string;
  /** Address the user signs in with */
  email: string;
  id: Id;
  role: Role;
};
export type LoginResponse = {
  /** Sent as `Authorization: Bearer <token>` on every other call */
  accessToken: string;
  expiresAt: IsoDateTime & unknown;
  /** Spent once by `refreshSession` to get a new access token */
  refreshToken: string;
  user: SessionUser;
};
export type ProblemCode =
  | "validation_failed"
  | "unauthorized"
  | "forbidden"
  | "invalid_credentials"
  | "session_expired"
  | "not_found"
  | "product_not_found"
  | "evaluation_not_found"
  | "lookup_not_found"
  | "lookup_expired"
  | "review_edit_not_found"
  | "review_edit_not_pending"
  | "ranking_not_found"
  | "favorite_already_exists"
  | "history_entry_not_found"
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
export type ValidationIssue = {
  /** Machine readable reason: the Zod issue code or a domain rule */
  code: string;
  /** Message to show next to the field */
  message: string;
  /** Dotted path of the field at fault, empty when the whole body is at fault. This is what a form passes to `setError`. */
  path: string;
};
export type ValidationProblem = Problem & {
  code?: "validation_failed";
  issues: ValidationIssue[];
};
export type LoginRequest = {
  email: string;
  /** Never echoed back, never logged */
  password: string;
};
export type RefreshRequest = {
  /** The refresh token of the session to renew */
  refreshToken: string;
};
export const {
  useLoginMutation,
  useGetCurrentUserQuery,
  useLazyGetCurrentUserQuery,
  useRefreshSessionMutation,
} = injectedRtkApi;

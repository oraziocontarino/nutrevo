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
    completeOAuth: build.mutation<
      CompleteOAuthApiResponse,
      CompleteOAuthApiArg
    >({
      query: (queryArg) => ({
        url: `/api/auth/oauth/${queryArg.provider}/callback`,
        method: "POST",
        body: queryArg.oAuthCallbackRequest,
      }),
    }),
    startOAuth: build.query<StartOAuthApiResponse, StartOAuthApiArg>({
      query: (queryArg) => ({
        url: `/api/auth/oauth/${queryArg.provider}/start`,
        params: {
          redirectUri: queryArg.redirectUri,
        },
      }),
    }),
    changePassword: build.mutation<
      ChangePasswordApiResponse,
      ChangePasswordApiArg
    >({
      query: (queryArg) => ({
        url: `/api/auth/password/change`,
        method: "POST",
        body: queryArg.changePasswordRequest,
      }),
    }),
    resetPassword: build.mutation<
      ResetPasswordApiResponse,
      ResetPasswordApiArg
    >({
      query: (queryArg) => ({
        url: `/api/auth/password/reset`,
        method: "POST",
        body: queryArg.resetPasswordRequest,
      }),
    }),
    requestPasswordReset: build.mutation<
      RequestPasswordResetApiResponse,
      RequestPasswordResetApiArg
    >({
      query: (queryArg) => ({
        url: `/api/auth/password/reset-request`,
        method: "POST",
        body: queryArg.requestPasswordResetRequest,
      }),
    }),
    getAuthProviders: build.query<
      GetAuthProvidersApiResponse,
      GetAuthProvidersApiArg
    >({
      query: () => ({ url: `/api/auth/providers` }),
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
    register: build.mutation<RegisterApiResponse, RegisterApiArg>({
      query: (queryArg) => ({
        url: `/api/auth/register`,
        method: "POST",
        body: queryArg.registerRequest,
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
export type CompleteOAuthApiResponse =
  /** status 200 The session the provider vouched for */ LoginResponse;
export type CompleteOAuthApiArg = {
  /** An identity provider the user can sign in with */
  provider: OAuthProvider;
  /** The code, the `state` of `startOAuth` and the same redirect */
  oAuthCallbackRequest: OAuthCallbackRequest;
};
export type StartOAuthApiResponse =
  /** status 200 Where to send the user */ OAuthStart;
export type StartOAuthApiArg = {
  /** An identity provider the user can sign in with */
  provider: OAuthProvider;
  /** Where the provider sends the user back. The server accepts only the ones it knows. */
  redirectUri: string;
};
export type ChangePasswordApiResponse = unknown;
export type ChangePasswordApiArg = {
  /** The password in force, when there is one, and the new one */
  changePasswordRequest: ChangePasswordRequest;
};
export type ResetPasswordApiResponse =
  /** status 200 The new session */ LoginResponse;
export type ResetPasswordApiArg = {
  /** The token of the email and the password that replaces the old one */
  resetPasswordRequest: ResetPasswordRequest;
};
export type RequestPasswordResetApiResponse =
  /** status 202 The request was taken */ PasswordResetRequested;
export type RequestPasswordResetApiArg = {
  /** The address to send the link to */
  requestPasswordResetRequest: RequestPasswordResetRequest;
};
export type GetAuthProvidersApiResponse =
  /** status 200 The providers that are really configured */ AuthProviders;
export type GetAuthProvidersApiArg = void;
export type RefreshSessionApiResponse =
  /** status 200 A session that starts again */ LoginResponse;
export type RefreshSessionApiArg = {
  /** The refresh token of the session to renew */
  refreshRequest: RefreshRequest;
};
export type RegisterApiResponse =
  /** status 201 The account, and the session that starts with it */ LoginResponse;
export type RegisterApiArg = {
  /** The address, the name to show and the password */
  registerRequest: RegisterRequest;
};
export type IsoDateTime = string;
export type Id = string;
export type OAuthProvider = "google" | "apple";
export type Role = "user" | "admin";
export type SessionUser = {
  /** Name to show in the interface */
  displayName: string;
  /** Address the user signs in with */
  email: string;
  /** Whether this account has a password at all. Whoever came in through a provider only has none, so the «change password» screen must not ask for a current one. */
  hasPassword: boolean;
  id: Id;
  /** The providers this account is linked to. Always present: an empty array means «email and password only». */
  linkedProviders: OAuthProvider[];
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
export type LoginRequest = {
  email: string;
  /** Never echoed back, never logged */
  password: string;
};
export type OAuthCallbackRequest = {
  /** The authorization code the provider handed the client */
  code: string;
  /** The very redirect the authorization was started with */
  redirectUri: string;
  /** The `state` of `startOAuth`, unchanged */
  state: string;
};
export type OAuthStart = {
  /** The page of the provider the user is sent to */
  authorizationUrl: string;
  /** Opaque value to hand back in the callback. It is what ties the answer to this request. */
  state: string;
};
export type ChangePasswordRequest = {
  /** The password in force, required only when the account already has one */
  currentPassword?: string;
  /** The password that takes its place */
  newPassword: string;
};
export type ResetPasswordRequest = {
  /** The new password. Never echoed back, never logged. */
  password: string;
  /** The one time token the reset email carried */
  token: string;
};
export type PasswordResetRequested = {
  /** Always true. It says the request was taken, never whether the address is known. */
  ok: true;
};
export type RequestPasswordResetRequest = {
  email: string;
};
export type AuthProviders = {
  /** The providers configured on this server, in no particular order. Empty is a normal answer. */
  providers: OAuthProvider[];
};
export type RefreshRequest = {
  /** The refresh token of the session to renew */
  refreshToken: string;
};
export type RegisterRequest = {
  /** Name to show in the interface */
  displayName: string;
  email: string;
  /** Never echoed back, never logged */
  password: string;
};
export const {
  useLoginMutation,
  useGetCurrentUserQuery,
  useLazyGetCurrentUserQuery,
  useCompleteOAuthMutation,
  useStartOAuthQuery,
  useLazyStartOAuthQuery,
  useChangePasswordMutation,
  useResetPasswordMutation,
  useRequestPasswordResetMutation,
  useGetAuthProvidersQuery,
  useLazyGetAuthProvidersQuery,
  useRefreshSessionMutation,
  useRegisterMutation,
} = injectedRtkApi;

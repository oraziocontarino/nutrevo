/**
 * Who is signed in, and the session they are signed in with.
 *
 * A session is exactly a `LoginResponse`: that is what `POST /api/auth/login` answers
 * and what `TokenStorage` parks, so one factory serves both the mock and the
 * `seedSession` that writes it into the browser before the app starts.
 *
 * No password is ever built here: it travels only in the request, never in an answer.
 */
import type {
  LoginResponse,
  OAuthStart,
  SessionUser,
} from "@nutrevo/contracts";

export const A_USER_EMAIL = "sara@example.com";
export const AN_ADMIN_EMAIL = "admin@example.com";

/** A password long enough for `LoginRequestSchema`, for the sign in form to type. */
export const A_PASSWORD = "una-password";

export function aUser(overrides: Partial<SessionUser> = {}): SessionUser {
  return {
    id: "usr-sara",
    email: A_USER_EMAIL,
    displayName: "Sara",
    role: "user",
    hasPassword: true,
    linkedProviders: [],
    ...overrides,
  };
}

export function anAdmin(overrides: Partial<SessionUser> = {}): SessionUser {
  return aUser({
    id: "usr-admin",
    email: AN_ADMIN_EMAIL,
    displayName: "Admin",
    role: "admin",
    hasPassword: true,
    linkedProviders: [],
    ...overrides,
  });
}

/**
 * A whole session. `expiresAt` is far in the future on purpose: nothing in the suite
 * depends on a clock, and a session that expires on its own would make a test flaky.
 */
export function aSession(
  overrides: Partial<LoginResponse> = {},
): LoginResponse {
  return {
    accessToken: "e2e-access-token",
    refreshToken: "e2e-refresh-token",
    expiresAt: "2099-01-01T00:00:00.000Z",
    user: aUser(),
    ...overrides,
  };
}

/** The same, for somebody who may open the administration panel. */
export function anAdminSession(
  overrides: Partial<LoginResponse> = {},
): LoginResponse {
  return aSession({
    accessToken: "e2e-admin-access-token",
    refreshToken: "e2e-admin-refresh-token",
    user: anAdmin(),
    ...overrides,
  });
}

/** The `state` the exchange is tied to. One value, so a test can send it back. */
export const A_OAUTH_STATE = "e2e-oauth-state";

/** The code the provider hands back, spent once by `completeOAuth`. */
export const AN_OAUTH_CODE = "e2e-oauth-code";

/**
 * Where a provider would send the user, and the `state` that has to come back.
 *
 * `authorizationUrl` is given by whoever builds the mock, because in a test the
 * «provider» is the application's own callback route: a real address would take the
 * browser off the page and out of the suite. The default below is a placeholder that
 * a test overrides with its own origin — see `oauthSignIn.e2e.ts`.
 */
export function anOAuthStart(overrides: Partial<OAuthStart> = {}): OAuthStart {
  return {
    authorizationUrl: "https://accounts.example.com/o/oauth2/v2/auth?id=e2e",
    state: A_OAUTH_STATE,
    ...overrides,
  };
}

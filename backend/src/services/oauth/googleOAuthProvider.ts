/**
 * Google, through its real OpenID Connect endpoints.
 *
 * Nothing here is clever: the authorization page is a URL with the parameters Google
 * documents, and the exchange is the shared one. The `scope` is the smallest that
 * answers the question we ask — who is this, and at what address — and no more:
 * asking for more would be asking the user to grant what we do not use.
 */
import type { GoogleOAuthConfig } from "../../config.js";
import { exchangeCodeForIdentity } from "./tokenExchange.js";
import type { OAuthIdentityProvider } from "./oauthProvider.js";

/** Where the user decides. */
export const GOOGLE_AUTHORIZATION_ENDPOINT =
  "https://accounts.google.com/o/oauth2/v2/auth";

/** Where the code is traded. */
export const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";

/** What the provider needs besides its keys. */
export interface GoogleProviderOptions {
  /** Replaced by the tests, which never reach the network. */
  readonly fetchImpl?: typeof fetch;
}

/** Google, ready to be called. */
export function createGoogleOAuthProvider(
  config: GoogleOAuthConfig,
  options: GoogleProviderOptions = {},
): OAuthIdentityProvider {
  return {
    provider: "google",

    authorizationUrl({ state, redirectUri }) {
      const url = new URL(GOOGLE_AUTHORIZATION_ENDPOINT);
      url.search = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
      }).toString();

      return url.toString();
    },

    async exchange({ code, redirectUri }) {
      return exchangeCodeForIdentity({
        tokenEndpoint: GOOGLE_TOKEN_ENDPOINT,
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        code,
        redirectUri,
        ...(options.fetchImpl === undefined
          ? {}
          : { fetchImpl: options.fetchImpl }),
      });
    },
  };
}

/**
 * Which identity providers this deployment really has, built from the environment.
 *
 * The map **is** the answer of `getAuthProviders`: a provider that is not in it is
 * not offered, and no interface shows a button for it. That is the whole rule, and
 * it is why the map is built here, once, instead of being guessed at the route.
 *
 *  - `fake` — both providers, standing in for the real ones without keys and without
 *    a network. It is the default, so the project works out of the box;
 *  - `real` — Google and Apple, each one only if its keys are complete;
 *  - `none` — nothing at all, which is a normal answer and an empty list.
 */
import type { OAuthProvider } from "@nutrevo/contracts";
import type { AppConfig } from "../../config.js";
import { createAppleOAuthProvider } from "./appleOAuthProvider.js";
import { createFakeOAuthProvider } from "./fakeOAuthProvider.js";
import { createGoogleOAuthProvider } from "./googleOAuthProvider.js";
import type { OAuthIdentityProvider } from "./oauthProvider.js";

export type {
  AuthorizationRequest,
  ExchangeRequest,
  OAuthIdentityProvider,
  ProviderIdentity,
} from "./oauthProvider.js";
export {
  FAKE_AUTHORIZE_PATH,
  FAKE_DEFAULT_EMAIL,
  createFakeOAuthProvider,
  fakeAuthorizationCode,
  readFakeAuthorizationCode,
} from "./fakeOAuthProvider.js";
export { createGoogleOAuthProvider } from "./googleOAuthProvider.js";
export {
  buildAppleClientSecret,
  createAppleOAuthProvider,
} from "./appleOAuthProvider.js";

/** The providers this server offers, by name. */
export type OAuthProviders = ReadonlyMap<OAuthProvider, OAuthIdentityProvider>;

/** Builds them from the configuration. */
export function createOAuthProviders(config: AppConfig): OAuthProviders {
  const providers = new Map<OAuthProvider, OAuthIdentityProvider>();

  if (config.oauth.mode === "fake") {
    for (const provider of ["google", "apple"] as const) {
      providers.set(
        provider,
        createFakeOAuthProvider(provider, {
          publicUrl: config.oauth.publicUrl,
        }),
      );
    }

    return providers;
  }

  if (config.oauth.mode === "none") {
    return providers;
  }

  if (config.oauth.google !== undefined) {
    providers.set("google", createGoogleOAuthProvider(config.oauth.google));
  }

  if (config.oauth.apple !== undefined) {
    providers.set("apple", createAppleOAuthProvider(config.oauth.apple));
  }

  return providers;
}

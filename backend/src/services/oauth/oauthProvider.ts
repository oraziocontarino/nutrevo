/**
 * The interface every identity provider is reached through.
 *
 * Two operations and nothing else, the same bargain `AiProvider` makes: above this
 * file nothing knows whether the answer came from Google, from Apple or from the
 * fake one, and nothing knows a key. A provider that is not configured simply does
 * not exist in the map, which is what `getAuthProviders` answers from.
 */
import { z } from "zod";
import type { OAuthProvider } from "@nutrevo/contracts";

/** Who the provider says the person is. */
export interface ProviderIdentity {
  /** The identifier the provider gives them, stable across their renames. */
  readonly providerUserId: string;
  readonly email: string;
  readonly displayName: string;
  /**
   * Whether the provider **declares the address verified**.
   *
   * It is on the interface, and not left implicit, because one decision of
   * `completeOAuth` hangs on it: an identity whose address already belongs to an
   * account is linked to that account only when the provider vouches for the
   * address. Without this field that rule could not be written, and the only
   * remaining option would be to trust every address — which is how an account is
   * taken over by whoever can create a provider account with somebody else's
   * address.
   */
  readonly emailVerified: boolean;
}

/** What `authorizationUrl` needs. */
export interface AuthorizationRequest {
  readonly state: string;
  /**
   * Where the provider sends the user back. It is an address of the web app, and
   * `startOAuth` has already checked that it sits on the public origin — which is
   * also what a real provider demands, since it compares this value with the
   * redirect registered in its console.
   */
  readonly redirectUri: string;
  /**
   * The origin the browser reached this service on, scheme and port included
   * (`https://127.0.0.1:8445`).
   *
   * Google and Apple have no use for it — their authorization page is their own —
   * but the fake provider's page is served by this very backend, and building it on
   * the listening socket (`http://0.0.0.0:3002`) is an address no browser can
   * follow. See `services/publicOrigin.ts`.
   */
  readonly publicOrigin: string;
}

/** What `exchange` needs. */
export interface ExchangeRequest {
  readonly code: string;
  readonly redirectUri: string;
}

/** One identity provider, configured and ready to be called. */
export interface OAuthIdentityProvider {
  readonly provider: OAuthProvider;
  /** Where the user is sent to decide. No network: it is a URL, built. */
  authorizationUrl(request: AuthorizationRequest): string;
  /** The code, traded for an identity. This one does talk to the provider. */
  exchange(request: ExchangeRequest): Promise<ProviderIdentity>;
}

/**
 * The claims of an OpenID Connect `id_token`, as much of them as we read.
 *
 * It is parsed with a schema like every other answer that comes from outside: what
 * the provider sends is **data**, and a field that is missing or of the wrong type
 * is a `502`, not a surprise three lines later.
 */
export const IdTokenClaimsSchema = z.object({
  sub: z.string().min(1),
  email: z.string().min(1),
  /** Google sends a boolean, Apple a string: both spellings are accepted. */
  email_verified: z.union([z.boolean(), z.enum(["true", "false"])]).optional(),
  name: z.string().min(1).optional(),
});

/** The answer of a token endpoint, of which only the `id_token` is read. */
export const TokenEndpointAnswerSchema = z.object({
  id_token: z.string().min(1),
});

/** Whether the claims declare the address verified. */
export function isEmailVerified(
  claims: z.infer<typeof IdTokenClaimsSchema>,
): boolean {
  return claims.email_verified === true || claims.email_verified === "true";
}

/**
 * The claims of a JWT, read **without verifying the signature**.
 *
 * That is correct here and only here: the token did not arrive through a browser,
 * it was just fetched over TLS from the provider's own token endpoint, in a request
 * authenticated with our client secret. OpenID Connect says so in as many words
 * (Core, §3.1.3.7): the signature is what protects a token that travelled through
 * somebody else's hands, and this one did not. A token read from anywhere else
 * would have to be verified against the provider's keys.
 */
export function readIdTokenClaims(
  idToken: string,
): z.infer<typeof IdTokenClaimsSchema> | null {
  const payload = idToken.split(".")[1];
  if (payload === undefined) {
    return null;
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  const parsed = IdTokenClaimsSchema.safeParse(decoded);
  return parsed.success ? parsed.data : null;
}

/** The name shown in the interface, when the provider did not send one. */
export function displayNameOf(
  claims: z.infer<typeof IdTokenClaimsSchema>,
): string {
  return claims.name ?? claims.email.split("@")[0] ?? claims.email;
}

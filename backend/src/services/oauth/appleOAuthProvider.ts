/**
 * Apple, which looks like Google and is not.
 *
 * **Apple does not give out a client secret.** Where Google hands over a fixed string
 * that sits in the environment and is sent as it is, Apple wants a **JWT signed with
 * ES256**, built by us for every exchange and valid for a short while:
 *
 * ```
 * header  { "alg": "ES256", "kid": <key id> }
 * payload { "iss": <team id>, "iat": now, "exp": now + 5 min,
 *           "aud": "https://appleid.apple.com", "sub": <services id> }
 * ```
 *
 * signed with the private key of the `.p8` file downloaded once from the Apple
 * developer portal. That is why `AppleOAuthConfig` carries four values and not two:
 * the team id (`iss`), the key id (`kid`), the Services ID (`sub`, which also plays
 * the part of `client_id`) and the contents of the `.p8`. Without the key there is
 * no secret to build, so the provider is simply **not configured** and is never
 * offered — `getAuthProviders` will not name it and the interface shows no button.
 *
 * Two details that cost an afternoon to whoever meets them without knowing:
 *
 *  - the secret is good for at most six months, which is a ceiling, not a target:
 *    it is built per exchange here, so nothing ever expires in production;
 *  - Apple sends the person's **name only on the very first authorization**, in a
 *    form field beside the code, never in the `id_token`. What we read from the
 *    token is the address, and the display name falls back to its local part. A
 *    deployment that wants the real name has to keep it from that first callback.
 */
import { createPrivateKey, sign } from "node:crypto";
import type { AppleOAuthConfig } from "../../config.js";
import { AppError } from "../../plugins/errorHandler.js";
import { exchangeCodeForIdentity } from "./tokenExchange.js";
import type { OAuthIdentityProvider } from "./oauthProvider.js";

/** Where the user decides. */
export const APPLE_AUTHORIZATION_ENDPOINT =
  "https://appleid.apple.com/auth/authorize";

/** Where the code is traded. */
export const APPLE_TOKEN_ENDPOINT = "https://appleid.apple.com/auth/token";

/** Who the client secret is addressed to. */
export const APPLE_AUDIENCE = "https://appleid.apple.com";

/** How long a built client secret is good for, in seconds. Minutes, not months. */
export const APPLE_CLIENT_SECRET_TTL_SECONDS = 5 * 60;

/** One segment of a JWS: JSON, base64url, no padding. */
function segment(value: object): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

/**
 * The client secret Apple expects, built and signed on the spot.
 *
 * `dsaEncoding: "ieee-p1363"` is what makes this a JWS and not a mystery: Node
 * signs ECDSA in DER by default, while JOSE wants the raw `r || s` pair. Without it
 * Apple answers `invalid_client` and nothing says why.
 */
export function buildAppleClientSecret(
  config: AppleOAuthConfig,
  now: Date = new Date(),
): string {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const header = segment({ alg: "ES256", kid: config.keyId, typ: "JWT" });
  const payload = segment({
    iss: config.teamId,
    iat: issuedAt,
    exp: issuedAt + APPLE_CLIENT_SECRET_TTL_SECONDS,
    aud: APPLE_AUDIENCE,
    sub: config.clientId,
  });

  try {
    const signature = sign(
      "sha256",
      Buffer.from(`${header}.${payload}`, "utf8"),
      {
        key: createPrivateKey(config.privateKey),
        dsaEncoding: "ieee-p1363",
      },
    );

    return `${header}.${payload}.${signature.toString("base64url")}`;
  } catch (error) {
    // A `.p8` that does not parse is a misconfiguration of ours, not a failure of
    // Apple's — but from where the caller stands the provider is unusable, which is
    // what this code says. The cause goes to the log; the key never does.
    throw new AppError("oauth_provider_unavailable", { cause: error });
  }
}

/** What the provider needs besides its keys. */
export interface AppleProviderOptions {
  /** Replaced by the tests, which never reach the network. */
  readonly fetchImpl?: typeof fetch;
  /** The clock, so a test can hold it still. */
  readonly now?: () => Date;
}

/** Apple, ready to be called. */
export function createAppleOAuthProvider(
  config: AppleOAuthConfig,
  options: AppleProviderOptions = {},
): OAuthIdentityProvider {
  return {
    provider: "apple",

    authorizationUrl({ state, redirectUri }) {
      const url = new URL(APPLE_AUTHORIZATION_ENDPOINT);
      url.search = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "name email",
        // Apple sends the answer as a POST when any scope is asked for, and the
        // browser will not carry a cookie of ours to it. Nothing of ours depends on
        // one: the `state` is what ties the answer to the request.
        response_mode: "form_post",
        state,
      }).toString();

      return url.toString();
    },

    async exchange({ code, redirectUri }) {
      return exchangeCodeForIdentity({
        tokenEndpoint: APPLE_TOKEN_ENDPOINT,
        clientId: config.clientId,
        clientSecret: buildAppleClientSecret(config, options.now?.()),
        code,
        redirectUri,
        ...(options.fetchImpl === undefined
          ? {}
          : { fetchImpl: options.fetchImpl }),
      });
    },
  };
}

/**
 * The one network call an identity provider makes: the code, traded at its token
 * endpoint.
 *
 * Google and Apple answer the same OpenID Connect shape, so the request and the
 * reading of the answer are written once here. Three rules, the same ones the AI
 * client keeps:
 *
 *  - **the client secret never appears anywhere but in the body of this request.**
 *    Not in a log, not in an error, not in a problem detail;
 *  - **a timeout**, because a provider that never answers must not hold a request of
 *    ours open for as long as it feels like;
 *  - **the answer is parsed with a schema before anything reads it.** What the
 *    provider sends is data: a body that does not fit is `oauth_provider_unavailable`,
 *    which is what a client can act on, and never a crash halfway through.
 */
import { AppError } from "../../plugins/errorHandler.js";
import {
  TokenEndpointAnswerSchema,
  displayNameOf,
  isEmailVerified,
  readIdTokenClaims,
  type ProviderIdentity,
} from "./oauthProvider.js";

/** How long one exchange may take before it is given up on, in milliseconds. */
export const OAUTH_REQUEST_TIMEOUT_MS = 10_000;

/** What one exchange needs. */
export interface TokenExchangeRequest {
  readonly tokenEndpoint: string;
  readonly clientId: string;
  readonly clientSecret: string;
  readonly code: string;
  readonly redirectUri: string;
  /** Replaced by the tests, which never reach the network. */
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

/**
 * Trades the code and reads the identity out of the `id_token`.
 *
 * Everything that can go wrong on the provider's side — unreachable, a non 2xx, a
 * body that is not what it promised — comes out as the one error the contract
 * declares for it, `oauth_provider_unavailable` (502), with no detail that quotes
 * the provider back at the user.
 */
export async function exchangeCodeForIdentity(
  request: TokenExchangeRequest,
): Promise<ProviderIdentity> {
  const call = request.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, request.timeoutMs ?? OAUTH_REQUEST_TIMEOUT_MS);

  let body: unknown;
  try {
    const response = await call(request.tokenEndpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: request.code,
        redirect_uri: request.redirectUri,
        client_id: request.clientId,
        client_secret: request.clientSecret,
      }).toString(),
      signal: controller.signal,
    });

    if (!response.ok) {
      // The provider's own message is not repeated: it is written for a developer
      // reading a console, not for a user reading an interface, and it has been
      // known to echo parts of the request back.
      throw new AppError("oauth_provider_unavailable");
    }

    body = await response.json();
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError("oauth_provider_unavailable", { cause: error });
  } finally {
    clearTimeout(timer);
  }

  const answer = TokenEndpointAnswerSchema.safeParse(body);
  if (!answer.success) {
    throw new AppError("oauth_provider_unavailable", { cause: answer.error });
  }

  const claims = readIdTokenClaims(answer.data.id_token);
  if (claims === null) {
    throw new AppError("oauth_provider_unavailable");
  }

  return {
    providerUserId: claims.sub,
    email: claims.email,
    displayName: displayNameOf(claims),
    emailVerified: isEmailVerified(claims),
  };
}

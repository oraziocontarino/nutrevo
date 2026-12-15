/**
 * The provider that needs no keys, no network and no money.
 *
 * It is the same bargain `fakeAiProvider` makes, and it exists for the same reason:
 * **the whole round has to be walkable without buying anything.** Sign in, come back,
 * get a session, see the account linked — with `NUTREVO_OAUTH_PROVIDER=fake` all of
 * that works, in development and in the end to end suite, and the day the real keys
 * arrive nothing above this file changes.
 *
 * How it stands in for a provider:
 *
 *  - `authorizationUrl` points at a page of **this very backend**
 *    (`routes/oauthFake.ts`), which redirects straight back to the `redirectUri`
 *    with a fabricated `code` and the `state` it was given. No browser ever leaves
 *    for a third party;
 *  - `exchange` reads that code and answers a **stable** identity: the same code,
 *    and the same person behind the authorization page, always give the same
 *    `providerUserId`. Signing in twice lands on one account, which is the thing
 *    that most wants proving.
 *
 * The code carries the address rather than deriving one at random so that a test —
 * and a human walking the flow — can choose who is coming back: `?email=…` on the
 * authorization page. It is signed with nothing and proves nothing, which is fine:
 * it only ever travels between this file and the page next door.
 */
import { createHash } from "node:crypto";
import type { OAuthProvider } from "@nutrevo/contracts";
import { AppError } from "../../plugins/errorHandler.js";
import type { OAuthIdentityProvider } from "./oauthProvider.js";

/** The address the authorization page uses when nobody says otherwise. */
export const FAKE_DEFAULT_EMAIL = "sara.fake@example.com";

/** Where the fake authorization page lives, under the backend itself. */
export const FAKE_AUTHORIZE_PATH = "/api/auth/oauth/fake/authorize";

/** Everything a fabricated code says, which is a provider and an address. */
interface FakeCodeContents {
  readonly provider: OAuthProvider;
  readonly email: string;
}

/** A fabricated code: readable on purpose, a secret to nobody. */
export function fakeAuthorizationCode(contents: FakeCodeContents): string {
  return Buffer.from(`${contents.provider}:${contents.email}`, "utf8").toString(
    "base64url",
  );
}

/** What a fabricated code said, or `null` when it is not one of ours. */
export function readFakeAuthorizationCode(
  code: string,
): FakeCodeContents | null {
  const decoded = Buffer.from(code, "base64url").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator <= 0) {
    return null;
  }

  const provider = decoded.slice(0, separator);
  const email = decoded.slice(separator + 1);
  if ((provider !== "google" && provider !== "apple") || email === "") {
    return null;
  }

  return { provider, email };
}

/** A provider that walks the whole round without leaving the process. */
export function createFakeOAuthProvider(
  provider: OAuthProvider,
): OAuthIdentityProvider {
  return {
    provider,

    /**
     * The page is one of this backend's own, so it is built on the origin the
     * browser arrived on — never on the socket the process listens on. Built on the
     * latter it came out as `http://0.0.0.0:3002/…`, which a phone cannot resolve
     * and an https page refuses to follow: the button did nothing at all.
     */
    authorizationUrl({ state, redirectUri, publicOrigin }) {
      const url = new URL(`${publicOrigin}${FAKE_AUTHORIZE_PATH}`);
      url.search = new URLSearchParams({
        provider,
        state,
        redirect_uri: redirectUri,
      }).toString();

      return url.toString();
    },

    async exchange({ code }) {
      const contents = readFakeAuthorizationCode(code);
      if (contents === null || contents.provider !== provider) {
        // A code that was not fabricated by the page next door is exactly what an
        // unusable answer from a real provider is, and it is answered the same way.
        throw new AppError("oauth_provider_unavailable");
      }

      // Deterministic, and stable across runs: the identifier is a digest of the
      // address, so the same person always comes back to the same account.
      const providerUserId = createHash("sha256")
        .update(`${provider}:${contents.email}`, "utf8")
        .digest("hex")
        .slice(0, 24);

      const local = contents.email.split("@")[0] ?? contents.email;

      return {
        providerUserId,
        email: contents.email,
        displayName: local.replace(/[._-]+/g, " ").trim(),
        // The fake provider vouches for the address, the way a real one does for an
        // account it has verified: that is what makes the linking path walkable.
        emailVerified: true,
      };
    },
  };
}

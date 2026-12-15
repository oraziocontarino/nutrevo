/**
 * The two decisions of the provider round that no fake can exercise on its own:
 * what happens when the provider does **not** vouch for the address, and what the
 * map of providers looks like in each mode.
 *
 * The fake provider always declares the address verified, because it has to for the
 * round to be walkable. The refusal below is therefore driven by a provider written
 * right here, which answers whatever the test needs it to answer.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createPrivateKey, generateKeyPairSync } from "node:crypto";
import { parseConfig } from "../config.js";
import { ensureIndexes } from "../plugins/indexes.js";
import { isAppError } from "../plugins/errorHandler.js";
import {
  createRepositories,
  type Repositories,
} from "../repositories/index.js";
import { startTestMongo, type TestMongo } from "../test/mongo.js";
import { aUser } from "../test/factories.js";
import { createAuthService, type AuthService } from "./authService.js";
import {
  buildAppleClientSecret,
  createOAuthProviders,
  type OAuthIdentityProvider,
  type OAuthProviders,
  type ProviderIdentity,
} from "./oauth/index.js";

let mongo: TestMongo;
let repositories: Repositories;

const REDIRECT_URI = "https://nutrevo.local/auth/callback/google";

/** The origin the request came in on, which is where the web app is served from. */
const REQUEST_ORIGIN = "https://nutrevo.local";

/** What `startOAuth` is asked, when the test cares about neither of the two. */
function aStart(redirectUri: string = REDIRECT_URI) {
  return { redirectUri, requestOrigin: REQUEST_ORIGIN };
}

/** A provider that answers exactly what a test needs, without a network. */
function stubProvider(identity: ProviderIdentity): OAuthIdentityProvider {
  return {
    provider: "google",
    authorizationUrl: ({ state }) => `https://provider.invalid/?state=${state}`,
    exchange: async () => identity,
  };
}

/** The service, built on a map holding that one provider. */
function serviceWith(provider: OAuthIdentityProvider): AuthService {
  const providers: OAuthProviders = new Map([[provider.provider, provider]]);
  return createAuthService(repositories, { oauth: providers });
}

/** The code of the error a promise rejected with, or `null`. */
async function codeOfRejection(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return isAppError(error) ? error.code : "not-an-app-error";
  }

  return "it-did-not-reject";
}

beforeAll(async () => {
  mongo = await startTestMongo();
  repositories = createRepositories(mongo.db);
}, 120_000);

afterAll(async () => {
  await mongo.stop();
});

beforeEach(async () => {
  await mongo.clear();
  await ensureIndexes(mongo.db);
});

describe("completeOAuth and an address somebody already holds", () => {
  const unverified: ProviderIdentity = {
    providerUserId: "provider-user-1",
    email: "sara@example.com",
    displayName: "Qualcun Altro",
    emailVerified: false,
  };

  it("refuses to link when the provider does not vouch for the address", async () => {
    await repositories.users.insert(await aUser({ email: "sara@example.com" }));

    const auth = serviceWith(stubProvider(unverified));
    const started = await auth.startOAuth("google", aStart());

    // This is the bound on the trust: without a verified address, anybody able to
    // open a provider account naming somebody else's address would walk into their
    // Nutrevo account.
    await expect(
      codeOfRejection(
        auth.completeOAuth("google", {
          code: "qualunque",
          state: started.state,
          redirectUri: REDIRECT_URI,
        }),
      ),
    ).resolves.toBe("email_taken");

    await expect(repositories.identities.count()).resolves.toBe(0);
  });

  it("links it when the provider does vouch for the address", async () => {
    const existing = await repositories.users.insert(
      await aUser({ email: "sara@example.com" }),
    );

    const auth = serviceWith(
      stubProvider({ ...unverified, emailVerified: true }),
    );
    const started = await auth.startOAuth("google", aStart());
    const session = await auth.completeOAuth("google", {
      code: "qualunque",
      state: started.state,
      redirectUri: REDIRECT_URI,
    });

    expect(session.user.id).toBe(existing.id);
    expect(session.user.linkedProviders).toStrictEqual(["google"]);
  });

  it("keeps nv_identities and the copy on the user saying the same thing", async () => {
    const auth = serviceWith(
      stubProvider({ ...unverified, emailVerified: true }),
    );
    const started = await auth.startOAuth("google", aStart());
    const session = await auth.completeOAuth("google", {
      code: "qualunque",
      state: started.state,
      redirectUri: REDIRECT_URI,
    });

    // The denormalised array is only worth having while it agrees with the
    // collection that owns the truth.
    await expect(
      repositories.identities.providersOf(session.user.id),
    ).resolves.toStrictEqual(["google"]);
    expect(session.user.linkedProviders).toStrictEqual(["google"]);
  });
});

describe("startOAuth and the redirects it accepts", () => {
  it("refuses a redirect the server does not know, when a list was given", async () => {
    const auth = createAuthService(repositories, {
      oauth: new Map([
        [
          "google",
          stubProvider({
            providerUserId: "provider-user-2",
            email: "altra@example.com",
            displayName: "Altra",
            emailVerified: true,
          }),
        ],
      ]),
      allowedRedirectUris: [REDIRECT_URI],
    });

    await expect(
      codeOfRejection(
        auth.startOAuth(
          "google",
          aStart("https://altrove.example.com/callback"),
        ),
      ),
    ).resolves.toBe("validation_failed");

    await expect(auth.startOAuth("google", aStart())).resolves.toHaveProperty(
      "state",
    );
  });

  it("refuses a provider this deployment has no keys for", async () => {
    const auth = createAuthService(repositories, { oauth: new Map() });

    await expect(
      codeOfRejection(auth.startOAuth("apple", aStart())),
    ).resolves.toBe("oauth_provider_not_enabled");
  });
});

describe("the providers a deployment really has", () => {
  /** A configuration that needs nothing from the machine. */
  function configWith(env: Record<string, string>) {
    return parseConfig({
      NODE_ENV: "test",
      NUTREVO_MONGO_URI: "mongodb://127.0.0.1:27017/db_nutrevo_unused",
      ...env,
    });
  }

  it("offers both in fake mode, which is the default", () => {
    const providers = createOAuthProviders(configWith({}));
    expect([...providers.keys()].sort()).toStrictEqual(["apple", "google"]);
  });

  it("offers nothing at all when the mode says none", () => {
    const providers = createOAuthProviders(
      configWith({ NUTREVO_OAUTH_PROVIDER: "none" }),
    );
    expect([...providers.keys()]).toStrictEqual([]);
  });

  it("offers only what it has complete keys for", () => {
    const providers = createOAuthProviders(
      configWith({
        NUTREVO_OAUTH_PROVIDER: "real",
        NUTREVO_GOOGLE_CLIENT_ID: "an-id",
        NUTREVO_GOOGLE_CLIENT_SECRET: "a-secret",
        // Apple, half configured: no key, so it is not offered at all rather than
        // offered and broken.
        NUTREVO_APPLE_CLIENT_ID: "an-id",
        NUTREVO_APPLE_TEAM_ID: "a-team",
      }),
    );

    expect([...providers.keys()]).toStrictEqual(["google"]);
  });
});

describe("the client secret Apple wants", () => {
  it("is an ES256 JWT, signed with the key, not a fixed string", () => {
    const { privateKey } = generateKeyPairSync("ec", {
      namedCurve: "prime256v1",
    });

    const secret = buildAppleClientSecret(
      {
        clientId: "com.nutrevo.web",
        teamId: "TEAMID1234",
        keyId: "KEYID5678",
        privateKey: privateKey
          .export({ type: "pkcs8", format: "pem" })
          .toString(),
      },
      new Date("2026-03-14T08:00:00.000Z"),
    );

    const [rawHeader, rawPayload, signature] = secret.split(".");
    const header: unknown = JSON.parse(
      Buffer.from(rawHeader ?? "", "base64url").toString("utf8"),
    );
    const payload: unknown = JSON.parse(
      Buffer.from(rawPayload ?? "", "base64url").toString("utf8"),
    );

    expect(header).toMatchObject({ alg: "ES256", kid: "KEYID5678" });
    expect(payload).toMatchObject({
      iss: "TEAMID1234",
      aud: "https://appleid.apple.com",
      sub: "com.nutrevo.web",
    });
    // Raw `r || s`, which is what JOSE wants: 64 bytes for P-256. A DER signature
    // would be longer and Apple would answer `invalid_client`.
    expect(Buffer.from(signature ?? "", "base64url")).toHaveLength(64);
  });

  it("says the provider is unusable when the key does not parse", () => {
    expect(() =>
      buildAppleClientSecret({
        clientId: "com.nutrevo.web",
        teamId: "TEAMID1234",
        keyId: "KEYID5678",
        privateKey: "non-e-una-chiave",
      }),
    ).toThrow();

    // And a real key does parse, so the test above is not passing by accident.
    const { privateKey } = generateKeyPairSync("ec", {
      namedCurve: "prime256v1",
    });
    expect(() =>
      createPrivateKey(
        privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      ),
    ).not.toThrow();
  });
});

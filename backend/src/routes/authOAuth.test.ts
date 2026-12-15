/**
 * The whole provider round, walked without a key and without a network.
 *
 * `NUTREVO_OAUTH_PROVIDER=fake` is the default, so this is the service as a
 * developer meets it: `start` hands back a page of the backend itself, that page
 * redirects with a fabricated code, and `callback` trades it for a session. What is
 * really being proved is the state: that it is spent once, and that it is good only
 * for the provider and the redirect it was opened with.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  AuthProvidersSchema,
  LoginResponseSchema,
  OAuthStartSchema,
  ProblemSchema,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { COLLECTIONS } from "../repositories/collections.js";
import { startTestApp, type TestApp } from "../test/app.js";
import { aUser } from "../test/factories.js";

let harness: TestApp;

const REDIRECT_URI = "https://nutrevo.local/auth/callback/google";

beforeAll(async () => {
  harness = await startTestApp();
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
});

/** Starts an authorization and answers what the contract promises. */
async function start(
  provider: "google" | "apple" = "google",
  redirectUri: string = REDIRECT_URI,
) {
  const response = await harness.app.inject({
    method: "GET",
    url: `/api/auth/oauth/${provider}/start`,
    query: { redirectUri },
  });

  return { statusCode: response.statusCode, body: response.json() as unknown };
}

/**
 * Walks the stand-in authorization page the way a browser would, and answers the
 * code it was sent back with.
 */
async function authorize(
  authorizationUrl: string,
  email?: string,
): Promise<{ code: string; state: string }> {
  const url = new URL(authorizationUrl);
  if (email !== undefined) {
    url.searchParams.set("email", email);
  }

  const response = await harness.app.inject({
    method: "GET",
    url: `${url.pathname}${url.search}`,
  });

  expect(response.statusCode).toBe(302);
  const location = new URL(response.headers["location"] ?? "");

  return {
    code: location.searchParams.get("code") ?? "",
    state: location.searchParams.get("state") ?? "",
  };
}

/** Trades a code for a session. */
async function callback(
  payload: { code: string; state: string; redirectUri?: string },
  provider: "google" | "apple" = "google",
) {
  const response = await harness.app.inject({
    method: "POST",
    url: `/api/auth/oauth/${provider}/callback`,
    payload: {
      code: payload.code,
      state: payload.state,
      redirectUri: payload.redirectUri ?? REDIRECT_URI,
    },
  });

  return { statusCode: response.statusCode, body: response.json() as unknown };
}

/** The whole round, from nothing to a session. */
async function signInWithProvider(email?: string) {
  const started = OAuthStartSchema.parse((await start()).body);
  const authorized = await authorize(started.authorizationUrl, email);
  return callback(authorized);
}

describe("getAuthProviders", () => {
  it("names both of them in fake mode, so the round can be walked", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/auth/providers",
    });

    expect(response.statusCode).toBe(200);
    expect(
      AuthProvidersSchema.parse(response.json()).providers.sort(),
    ).toStrictEqual(["apple", "google"]);
  });
});

describe("startOAuth", () => {
  it("hands back a page to go to and the state that must come back", async () => {
    const { statusCode, body } = await start();

    expect(statusCode).toBe(200);
    const started = OAuthStartSchema.parse(body);
    expect(started.authorizationUrl).toContain(
      "/api/auth/oauth/fake/authorize",
    );
    expect(started.state.length).toBeGreaterThan(20);

    const stored = await harness.mongo.db
      .collection(COLLECTIONS.oauthStates)
      .findOne({ state: started.state });

    expect(stored?.["provider"]).toBe("google");
    expect(stored?.["redirectUri"]).toBe(REDIRECT_URI);
  });

  it("refuses a provider nobody configured", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/auth/oauth/instagram/start",
      query: { redirectUri: REDIRECT_URI },
    });

    // Not in `OAuthProvider` at all: the schema of the route refuses it first.
    expect(response.statusCode).toBe(422);
  });
});

describe("completeOAuth", () => {
  it("opens an account for an address nobody holds, and links it", async () => {
    const { statusCode, body } = await signInWithProvider("nuova@example.com");

    expect(statusCode).toBe(200);
    const login = LoginResponseSchema.parse(body);
    expect(login.user.email).toBe("nuova@example.com");
    expect(login.user.hasPassword).toBe(false);
    expect(login.user.linkedProviders).toStrictEqual(["google"]);

    await expect(harness.app.repositories.identities.count()).resolves.toBe(1);
  });

  it("lands on the same account the second time, instead of opening another", async () => {
    const first = LoginResponseSchema.parse(
      (await signInWithProvider("nuova@example.com")).body,
    );
    const second = LoginResponseSchema.parse(
      (await signInWithProvider("nuova@example.com")).body,
    );

    expect(second.user.id).toBe(first.user.id);
    expect(second.accessToken).not.toBe(first.accessToken);
    await expect(harness.app.repositories.users.count()).resolves.toBe(1);
    await expect(harness.app.repositories.identities.count()).resolves.toBe(1);
  });

  it("links the provider to the account that already holds that address", async () => {
    // The decision of the owner of this project, written down in `authService`: the
    // address is verified by the provider, so it is the same person.
    const existing = await harness.app.repositories.users.insert(
      await aUser({ email: "sara@example.com" }),
    );

    const login = LoginResponseSchema.parse(
      (await signInWithProvider("sara@example.com")).body,
    );

    expect(login.user.id).toBe(existing.id);
    // The account keeps its password **and** gains the link: two ways in, one
    // account.
    expect(login.user.hasPassword).toBe(true);
    expect(login.user.linkedProviders).toStrictEqual(["google"]);
  });

  it("refuses a state that has already been spent", async () => {
    const started = OAuthStartSchema.parse((await start()).body);
    const authorized = await authorize(started.authorizationUrl);

    const first = await callback(authorized);
    expect(first.statusCode).toBe(200);

    const second = await callback(authorized);

    expect(second.statusCode).toBe(400);
    expect(ProblemSchema.parse(second.body).code).toBe("oauth_state_invalid");
  });

  it("refuses a state that was never minted", async () => {
    const started = OAuthStartSchema.parse((await start()).body);
    const authorized = await authorize(started.authorizationUrl);

    const response = await callback({
      code: authorized.code,
      state: "inventato",
    });

    expect(response.statusCode).toBe(400);
    expect(ProblemSchema.parse(response.body).code).toBe("oauth_state_invalid");
  });

  it("refuses a state used with another redirect than the one it was opened with", async () => {
    const started = OAuthStartSchema.parse((await start()).body);
    const authorized = await authorize(started.authorizationUrl);

    const response = await callback({
      ...authorized,
      redirectUri: "https://altrove.example.com/callback",
    });

    expect(response.statusCode).toBe(400);
    expect(ProblemSchema.parse(response.body).code).toBe("oauth_state_invalid");
  });

  it("refuses a state used with another provider than the one it was opened with", async () => {
    const started = OAuthStartSchema.parse((await start("google")).body);
    const authorized = await authorize(started.authorizationUrl);

    const response = await callback(authorized, "apple");

    expect(response.statusCode).toBe(400);
    expect(ProblemSchema.parse(response.body).code).toBe("oauth_state_invalid");
  });

  it("answers 502 for a code the provider cannot make sense of", async () => {
    const started = OAuthStartSchema.parse((await start()).body);

    const response = await callback({
      code: "non-e-un-codice",
      state: started.state,
    });

    expect(response.statusCode).toBe(502);
    expect(ProblemSchema.parse(response.body).code).toBe(
      "oauth_provider_unavailable",
    );
  });

  it("spends the state even when the exchange fails, so it cannot be retried", async () => {
    const started = OAuthStartSchema.parse((await start()).body);
    await callback({ code: "non-e-un-codice", state: started.state });

    await expect(harness.app.repositories.oauthStates.count()).resolves.toBe(0);
  });
});

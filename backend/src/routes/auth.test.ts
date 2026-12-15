import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  LoginResponseSchema,
  ProblemSchema,
  SessionUserSchema,
} from "@nutrevo/contracts";
import { COLLECTIONS } from "../repositories/collections.js";
import { ensureIndexes } from "../plugins/indexes.js";
import { TEST_PASSWORD, aUser } from "../test/factories.js";
import { startTestApp, type TestApp } from "../test/app.js";

let harness: TestApp;

beforeAll(async () => {
  harness = await startTestApp();
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
  await harness.app.repositories.users.insert(await aUser());
});

/** Signs in and answers the body, which is the same shape as a refresh. */
async function signIn(password: string = TEST_PASSWORD) {
  const response = await harness.app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { email: "sara@example.com", password },
  });

  return { response, body: response.json() };
}

describe("login", () => {
  it("answers the tokens and the user", async () => {
    const { response, body } = await signIn();

    expect(response.statusCode).toBe(200);
    const login = LoginResponseSchema.parse(body);
    expect(login.user.email).toBe("sara@example.com");
    expect(login.accessToken).not.toBe(login.refreshToken);
  });

  it("matches the address whatever case it is written in", async () => {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "Sara@Example.com", password: TEST_PASSWORD },
    });

    expect(response.statusCode).toBe(200);
  });

  it("answers invalid_credentials for a wrong password", async () => {
    const { response, body } = await signIn("another-password");

    expect(response.statusCode).toBe(401);
    expect(ProblemSchema.parse(body).code).toBe("invalid_credentials");
  });

  it("answers invalid_credentials for an address nobody has, not not_found", async () => {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: "nobody@example.com", password: TEST_PASSWORD },
    });

    expect(response.statusCode).toBe(401);
    expect(ProblemSchema.parse(response.json()).code).toBe(
      "invalid_credentials",
    );
  });
});

describe("what ends up in the database", () => {
  it("never stores the password in the clear", async () => {
    const stored = await harness.mongo.db
      .collection(COLLECTIONS.users)
      .findOne({ email: "sara@example.com" });

    expect(JSON.stringify(stored)).not.toContain(TEST_PASSWORD);
    expect(stored?.["passwordHash"]).toMatch(/^scrypt\$/);
    expect(stored?.["password"]).toBeUndefined();
  });

  it("never stores a token, only its fingerprint", async () => {
    const { body } = await signIn();
    const login = LoginResponseSchema.parse(body);

    const session = await harness.mongo.db
      .collection(COLLECTIONS.sessions)
      .findOne({});

    const dumped = JSON.stringify(session);
    expect(dumped).not.toContain(login.accessToken);
    expect(dumped).not.toContain(login.refreshToken);
    expect(session?.["accessTokenHash"]).toMatch(/^[0-9a-f]{64}$/);
    expect(session?.["refreshTokenHash"]).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("getCurrentUser", () => {
  it("refuses a request with no token", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/auth/me",
    });

    expect(response.statusCode).toBe(401);
    expect(ProblemSchema.parse(response.json()).code).toBe("unauthorized");
  });

  it("refuses a token nobody minted", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: "Bearer not-a-real-token" },
    });

    expect(response.statusCode).toBe(401);
  });

  it("answers the user behind a good token", async () => {
    const { body } = await signIn();
    const login = LoginResponseSchema.parse(body);

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: `Bearer ${login.accessToken}` },
    });

    expect(response.statusCode).toBe(200);
    expect(SessionUserSchema.parse(response.json()).id).toBe(login.user.id);
  });
});

describe("refreshSession", () => {
  it("trades a refresh token for a new pair", async () => {
    const { body } = await signIn();
    const first = LoginResponseSchema.parse(body);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: first.refreshToken },
    });

    expect(response.statusCode).toBe(200);
    const second = LoginResponseSchema.parse(response.json());
    expect(second.accessToken).not.toBe(first.accessToken);
    expect(second.refreshToken).not.toBe(first.refreshToken);
  });

  it("spends the refresh token: the old one stops working at once", async () => {
    const { body } = await signIn();
    const first = LoginResponseSchema.parse(body);

    await harness.app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: first.refreshToken },
    });

    const again = await harness.app.inject({
      method: "POST",
      url: "/api/auth/refresh",
      payload: { refreshToken: first.refreshToken },
    });

    expect(again.statusCode).toBe(401);
    expect(ProblemSchema.parse(again.json()).code).toBe("session_expired");
  });

  it("revokes the access token too when the session row is deleted", async () => {
    const { body } = await signIn();
    const login = LoginResponseSchema.parse(body);

    // This is the whole reason the tokens are opaque instead of signed.
    await harness.mongo.db.collection(COLLECTIONS.sessions).deleteMany({});

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: `Bearer ${login.accessToken}` },
    });

    expect(response.statusCode).toBe(401);
  });
});

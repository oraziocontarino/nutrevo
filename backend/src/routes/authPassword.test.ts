/**
 * Opening an account, forgetting a password, resetting it and changing it.
 *
 * The happy paths matter less here than the four refusals: a reset token spent
 * twice, a reset token past its time, an address that does not exist answering the
 * same `202` as one that does, and a password change that really does throw the
 * other sessions out. Those are the ones that are worth a test, because when they
 * break nothing looks broken.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  LoginResponseSchema,
  PasswordResetRequestedSchema,
  ProblemSchema,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { COLLECTIONS } from "../repositories/collections.js";
import {
  recordingPasswordResetDelivery,
  type RecordingPasswordResetDelivery,
} from "../services/passwordResetDelivery.js";
import { startTestApp, type TestApp } from "../test/app.js";
import { TEST_PASSWORD, aUser } from "../test/factories.js";

let harness: TestApp;
let delivery: RecordingPasswordResetDelivery;

const EMAIL = "sara@example.com";
const NEW_PASSWORD = "una-password-nuova";

beforeAll(async () => {
  delivery = recordingPasswordResetDelivery();
  harness = await startTestApp({ passwordResetDelivery: delivery });
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
  delivery.sent.length = 0;
});

/** The user every test of this file starts from, with a password. */
async function anAccount(): Promise<void> {
  await harness.app.repositories.users.insert(await aUser());
}

/** Signs in and answers the parsed body. */
async function signIn(password: string = TEST_PASSWORD) {
  const response = await harness.app.inject({
    method: "POST",
    url: "/api/auth/login",
    payload: { email: EMAIL, password },
  });

  return { statusCode: response.statusCode, body: response.json() as unknown };
}

/** Asks for a reset and answers the token the delivery was handed. */
async function askForReset(email: string): Promise<string | undefined> {
  const response = await harness.app.inject({
    method: "POST",
    url: "/api/auth/password/reset-request",
    payload: { email },
  });

  expect(response.statusCode).toBe(202);
  expect(PasswordResetRequestedSchema.parse(response.json()).ok).toBe(true);

  return delivery.last()?.token;
}

describe("register", () => {
  it("opens the account and hands back a session with it", async () => {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "nuova@example.com",
        displayName: "Nuova",
        password: NEW_PASSWORD,
      },
    });

    expect(response.statusCode).toBe(201);
    const login = LoginResponseSchema.parse(response.json());
    expect(login.user.email).toBe("nuova@example.com");
    expect(login.user.role).toBe("user");
    expect(login.user.hasPassword).toBe(true);
    expect(login.user.linkedProviders).toStrictEqual([]);
    expect(login.accessToken).not.toBe(login.refreshToken);
  });

  it("refuses an address somebody already has", async () => {
    await anAccount();

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email: EMAIL, displayName: "Sara", password: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(409);
    expect(ProblemSchema.parse(response.json()).code).toBe("email_taken");
  });

  it("never stores the password in the clear", async () => {
    await harness.app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: "nuova@example.com",
        displayName: "Nuova",
        password: NEW_PASSWORD,
      },
    });

    const stored = await harness.mongo.db
      .collection(COLLECTIONS.users)
      .findOne({ email: "nuova@example.com" });

    expect(JSON.stringify(stored)).not.toContain(NEW_PASSWORD);
    expect(stored?.["passwordHash"]).toMatch(/^scrypt\$/);
  });
});

describe("requestPasswordReset", () => {
  it("answers 202 for an address nobody has, and writes nothing", async () => {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset-request",
      payload: { email: "nessuno@example.com" },
    });

    expect(response.statusCode).toBe(202);
    expect(PasswordResetRequestedSchema.parse(response.json()).ok).toBe(true);
    expect(delivery.sent).toHaveLength(0);
    await expect(harness.app.repositories.passwordResets.count()).resolves.toBe(
      0,
    );
  });

  it("takes an address that exists and one that does not about as long", async () => {
    await anAccount();

    const known = Date.now();
    await askForReset(EMAIL);
    const knownMs = Date.now() - known;

    const unknown = Date.now();
    await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset-request",
      payload: { email: "nessuno@example.com" },
    });
    const unknownMs = Date.now() - unknown;

    // Loose on purpose: a machine under load makes a tight ratio flaky, and what
    // this has to catch is an answer that comes back *at once* because the service
    // skipped the hash when the address was unknown. That would be a fraction of a
    // millisecond against a hundred, not a factor of three.
    expect(unknownMs).toBeGreaterThan(knownMs * 0.25);
  });

  it("stores a selector and a hash, never the token", async () => {
    await anAccount();
    const token = await askForReset(EMAIL);

    const stored = await harness.mongo.db
      .collection(COLLECTIONS.passwordResets)
      .findOne({});

    expect(token).toBeDefined();
    expect(JSON.stringify(stored)).not.toContain(token ?? "impossible");
    expect(stored?.["tokenHash"]).toMatch(/^scrypt\$/);
    expect(stored?.["usedAt"]).toBeUndefined();
  });
});

describe("resetPassword", () => {
  it("sets the new password and opens a session", async () => {
    await anAccount();
    const token = await askForReset(EMAIL);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(200);
    expect(LoginResponseSchema.parse(response.json()).user.email).toBe(EMAIL);

    await expect(signIn(NEW_PASSWORD)).resolves.toMatchObject({
      statusCode: 200,
    });
    await expect(signIn(TEST_PASSWORD)).resolves.toMatchObject({
      statusCode: 401,
    });
  });

  it("refuses a token that has already been spent", async () => {
    await anAccount();
    const token = await askForReset(EMAIL);

    const first = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: NEW_PASSWORD },
    });
    expect(first.statusCode).toBe(200);

    const second = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: "una-terza-password" },
    });

    expect(second.statusCode).toBe(400);
    expect(ProblemSchema.parse(second.json()).code).toBe("reset_token_invalid");

    // And the second password never took: a spent token changes nothing.
    await expect(signIn("una-terza-password")).resolves.toMatchObject({
      statusCode: 401,
    });
  });

  it("answers 410 for a token past its time, which is not the same as invalid", async () => {
    await anAccount();
    const token = await askForReset(EMAIL);

    await harness.mongo.db
      .collection(COLLECTIONS.passwordResets)
      .updateMany({}, { $set: { expiresAt: new Date(0) } });

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(410);
    expect(ProblemSchema.parse(response.json()).code).toBe(
      "reset_token_expired",
    );
  });

  it("refuses a token nobody minted", async () => {
    await anAccount();

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token: "inventato.del-tutto", password: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(400);
    expect(ProblemSchema.parse(response.json()).code).toBe(
      "reset_token_invalid",
    );
  });

  it("ends every session that was open: a reset locks the other one out", async () => {
    await anAccount();
    const other = LoginResponseSchema.parse((await signIn()).body);

    const token = await askForReset(EMAIL);
    await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: NEW_PASSWORD },
    });

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: `Bearer ${other.accessToken}` },
    });

    expect(response.statusCode).toBe(401);
  });
});

describe("changePassword", () => {
  it("replaces the password when the current one is right", async () => {
    await anAccount();
    const session = LoginResponseSchema.parse((await signIn()).body);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/change",
      headers: { authorization: `Bearer ${session.accessToken}` },
      payload: { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(204);
    await expect(signIn(NEW_PASSWORD)).resolves.toMatchObject({
      statusCode: 200,
    });
  });

  it("answers wrong_password when the current one is not right", async () => {
    await anAccount();
    const session = LoginResponseSchema.parse((await signIn()).body);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/change",
      headers: { authorization: `Bearer ${session.accessToken}` },
      payload: {
        currentPassword: "non-e-questa-qui",
        newPassword: NEW_PASSWORD,
      },
    });

    expect(response.statusCode).toBe(422);
    expect(ProblemSchema.parse(response.json()).code).toBe("wrong_password");
  });

  it("demands the current password when the account has one, even though the contract allows none", async () => {
    await anAccount();
    const session = LoginResponseSchema.parse((await signIn()).body);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/change",
      headers: { authorization: `Bearer ${session.accessToken}` },
      payload: { newPassword: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(422);
    expect(ProblemSchema.parse(response.json()).code).toBe("wrong_password");
  });

  it("gives a first password to an account that had none, asking for nothing", async () => {
    // The account of someone who only ever came in through a provider.
    const user = await harness.app.repositories.users.insert({
      email: "google@example.com",
      displayName: "Chi Usa Google",
      role: "user",
    });
    expect(user.hasPassword).toBe(false);

    const session = await harness.app.repositories.sessions.insert({
      userId: user.id,
      accessTokenHash:
        "0000000000000000000000000000000000000000000000000000000000000000",
      refreshTokenHash:
        "1111111111111111111111111111111111111111111111111111111111111111",
      accessTokenExpiresAt: new Date(Date.now() + 60_000),
      expiresAt: new Date(Date.now() + 60_000),
    });

    await harness.app.auth.changePassword({
      userId: user.id,
      sessionId: session.id,
      currentPassword: undefined,
      newPassword: NEW_PASSWORD,
    });

    const stored = await harness.app.repositories.users.byId(user.id);
    expect(stored?.hasPassword).toBe(true);
  });

  it("revokes the other sessions and spares the one it was called from", async () => {
    await anAccount();
    const first = LoginResponseSchema.parse((await signIn()).body);
    const second = LoginResponseSchema.parse((await signIn()).body);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/change",
      headers: { authorization: `Bearer ${first.accessToken}` },
      payload: { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD },
    });
    expect(response.statusCode).toBe(204);

    const stillIn = await harness.app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: `Bearer ${first.accessToken}` },
    });
    const thrownOut = await harness.app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { authorization: `Bearer ${second.accessToken}` },
    });

    expect(stillIn.statusCode).toBe(200);
    expect(thrownOut.statusCode).toBe(401);
  });

  it("kills a reset link that was asked for before the change", async () => {
    await anAccount();
    const token = await askForReset(EMAIL);
    const session = LoginResponseSchema.parse((await signIn()).body);

    await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/change",
      headers: { authorization: `Bearer ${session.accessToken}` },
      payload: { currentPassword: TEST_PASSWORD, newPassword: NEW_PASSWORD },
    });

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: "una-terza-password" },
    });

    expect(response.statusCode).toBe(400);
  });

  it("refuses a request with no token at all", async () => {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/change",
      payload: { newPassword: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(401);
  });
});

/**
 * The limits, counted **per target and not per caller**.
 *
 * nginx limits by address and that is another job: it does nothing about a thousand
 * machines trying a thousand passwords on one account, nor about somebody using our
 * reset route to flood a stranger's inbox. What is proved here is that the limit
 * trips, that a success forgets it, and — the one that matters most — that it
 * changes nothing at all about what `requestPasswordReset` answers.
 */
describe("the attempt limits", () => {
  /** One failed sign in. */
  async function failedSignIn(email: string = EMAIL) {
    return harness.app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email, password: "non-e-questa-qui" },
    });
  }

  it("stops signing in after ten wrong passwords on one address", async () => {
    await anAccount();

    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await failedSignIn()).statusCode).toBe(401);
    }

    const response = await failedSignIn();

    expect(response.statusCode).toBe(429);
    expect(ProblemSchema.parse(response.json()).code).toBe("rate_limited");
    expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("counts the address, not the caller: the right password is refused too", async () => {
    await anAccount();

    for (let attempt = 0; attempt < 11; attempt += 1) {
      await failedSignIn();
    }

    // The owner of the account pays for the attack as well, which is the known cost
    // of a limit per target. It lasts fifteen minutes and it is the only way to stop
    // guessing that is spread over many addresses.
    expect((await signIn()).statusCode).toBe(429);
  });

  it("leaves another address alone", async () => {
    await anAccount();
    await harness.app.repositories.users.insert(
      await aUser({ email: "altra@example.com" }),
    );

    for (let attempt = 0; attempt < 11; attempt += 1) {
      await failedSignIn();
    }

    const response = await failedSignIn("altra@example.com");
    expect(response.statusCode).toBe(401);
  });

  it("forgets the counter when a sign in works", async () => {
    await anAccount();

    for (let attempt = 0; attempt < 9; attempt += 1) {
      await failedSignIn();
    }

    expect((await signIn()).statusCode).toBe(200);

    // Without the counter being forgotten the attempts above would still be on the
    // record and these would run straight into the limit.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect((await failedSignIn()).statusCode).toBe(401);
    }
  });

  it("answers 202 for an unknown address even past the limit", async () => {
    // Six asks for an address nobody has. If the limit ever showed through the
    // status code, this is where it would: the seventh answer would differ from the
    // first, and from the answer a registered address gets.
    for (let attempt = 0; attempt < 7; attempt += 1) {
      const response = await harness.app.inject({
        method: "POST",
        url: "/api/auth/password/reset-request",
        payload: { email: "nessuno@example.com" },
      });

      expect(response.statusCode).toBe(202);
      expect(PasswordResetRequestedSchema.parse(response.json()).ok).toBe(true);
    }

    expect(delivery.sent).toHaveLength(0);
  });

  it("answers 202 for a known address past the limit too, and stops sending links", async () => {
    await anAccount();

    const statuses: number[] = [];
    for (let attempt = 0; attempt < 7; attempt += 1) {
      const response = await harness.app.inject({
        method: "POST",
        url: "/api/auth/password/reset-request",
        payload: { email: EMAIL },
      });
      statuses.push(response.statusCode);
    }

    // Seven identical answers, and the same seven an unknown address gets: the
    // limit is invisible from outside. What it does is stop the link.
    expect(statuses).toStrictEqual([202, 202, 202, 202, 202, 202, 202]);
    expect(delivery.sent).toHaveLength(5);
    await expect(harness.app.repositories.passwordResets.count()).resolves.toBe(
      5,
    );
  });

  it("stops a token being hammered, without inventing a status the contract does not have", async () => {
    await anAccount();
    const token = await askForReset(EMAIL);
    const selector = (token ?? "").split(".")[0] ?? "";
    const wrong = `${selector}.non-e-la-meta-giusta`;

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await harness.app.inject({
        method: "POST",
        url: "/api/auth/password/reset",
        payload: { token: wrong, password: NEW_PASSWORD },
      });
      expect(response.statusCode).toBe(400);
    }

    // Past the limit the real token stops working too, with the same `400`:
    // `resetPassword` declares no `429` in the contract, and a token somebody is
    // hammering is treated as unusable. The user asks for a new link.
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/auth/password/reset",
      payload: { token, password: NEW_PASSWORD },
    });

    expect(response.statusCode).toBe(400);
    expect(ProblemSchema.parse(response.json()).code).toBe(
      "reset_token_invalid",
    );
  });
});

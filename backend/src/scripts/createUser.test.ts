/**
 * The account creation command.
 *
 * It exercises `createUser`, which is everything the command does except the asking
 * and the three lines of glue, against `mongodb-memory-server`: the validation, the
 * connection, the indexes, the hashing and the write.
 *
 * The test that matters most is the last one. Counting the documents in `nv_users`
 * proves that something was written; only verifying the stored hash with the service
 * the login itself uses proves that the account can actually sign in — which is the
 * whole reason the command exists.
 *
 * The password never leaves this file, and `TEST_PASSWORD` is a literal in a test:
 * nothing here is a secret of the project.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { COLLECTIONS } from "../repositories/collections.js";
import { createRepositories } from "../repositories/index.js";
import { verifyPassword } from "../services/passwords.js";
import { startTestMongo, type TestMongo } from "../test/mongo.js";
import {
  createUser,
  CreateUserError,
  type CreateUserInput,
} from "./createUser.js";

let mongo: TestMongo;

/** The options the command is given, pointing at the throwaway database. */
function options(): { mongoUri: string; dbName: string } {
  return { mongoUri: mongo.uri, dbName: mongo.db.databaseName };
}

/** What an operator would type, with one field changed at a time. */
function input(overrides: Partial<CreateUserInput> = {}): CreateUserInput {
  return {
    email: "sara@example.com",
    displayName: "Sara",
    role: "admin",
    password: "una-password-lunga",
    ...overrides,
  };
}

/** The stored hash of an address, or a failure that says which address was missing. */
async function storedHashOf(email: string): Promise<string> {
  const stored = await createRepositories(mongo.db).users.byEmailWithHash(
    email,
  );
  if (stored === null || stored.passwordHash === null) {
    throw new Error(`No account with a password was written for ${email}`);
  }
  return stored.passwordHash;
}

/**
 * The day an account was opened, read from the document itself.
 *
 * `createdAt` is deliberately not part of `SessionUser` — the contracts have no use
 * for it — so this is the one thing a test has to go and look at in the collection.
 */
async function createdAtOf(email: string): Promise<unknown> {
  const document = await mongo.db
    .collection(COLLECTIONS.users)
    .findOne({ email });
  if (document === null) {
    throw new Error(`No account was written for ${email}`);
  }
  return document["createdAt"];
}

/** Whatever `createUser` rejected with, as a value the assertions can look at. */
async function rejectionOf(
  overrides: Partial<CreateUserInput>,
): Promise<unknown> {
  return createUser(options(), input(overrides)).then(
    () => null,
    (reason: unknown) => reason,
  );
}

beforeAll(async () => {
  mongo = await startTestMongo();
}, 120_000);

afterAll(async () => {
  await mongo.stop();
});

beforeEach(async () => {
  await mongo.clear();
});

describe("createUser", () => {
  it("connects on its own and writes the account", async () => {
    const outcome = await createUser(options(), input());

    expect(outcome.created).toBe(true);
    expect(outcome.user.email).toBe("sara@example.com");
    expect(outcome.user.displayName).toBe("Sara");
    expect(outcome.user.role).toBe("admin");

    const repositories = createRepositories(mongo.db);
    await expect(repositories.users.count()).resolves.toBe(1);
  });

  it("stores a password the login service accepts, so the account can sign in", async () => {
    await createUser(options(), input({ password: "una-password-lunga" }));

    const hash = await storedHashOf("sara@example.com");

    // The very service `POST /api/auth/login` checks a password with. Anything else
    // would prove that a string was written, not that it opens the door.
    await expect(verifyPassword("una-password-lunga", hash)).resolves.toBe(
      true,
    );
    await expect(verifyPassword("un'altra-password", hash)).resolves.toBe(
      false,
    );
    // Whatever is stored, it is not the password.
    expect(hash).not.toContain("una-password-lunga");
  });

  it("writes the address the way the repository matches it", async () => {
    const outcome = await createUser(
      options(),
      input({ email: "Sara@Example.COM" }),
    );

    expect(outcome.user.email).toBe("sara@example.com");
  });

  it("does not write a second account for an address it already knows", async () => {
    await createUser(options(), input());
    const again = await createUser(options(), input());

    expect(again.created).toBe(false);
    await expect(createRepositories(mongo.db).users.count()).resolves.toBe(1);
  });

  it("changes the password of an account it already knows, and says it did", async () => {
    await createUser(options(), input({ password: "la-prima-password" }));

    const again = await createUser(
      options(),
      input({ password: "la-seconda-password" }),
    );

    expect(again.created).toBe(false);

    // The point of the whole command for whoever has forgotten their password: the new
    // one opens the door and the old one no longer does.
    const hash = await storedHashOf("sara@example.com");
    await expect(verifyPassword("la-seconda-password", hash)).resolves.toBe(
      true,
    );
    await expect(verifyPassword("la-prima-password", hash)).resolves.toBe(
      false,
    );
  });

  it("rewrites the name and the role too, without moving the day the account was opened", async () => {
    await createUser(options(), input({ displayName: "Sara", role: "user" }));
    const opened = await createdAtOf("sara@example.com");

    await createUser(
      options(),
      input({ displayName: "Sara Rossi", role: "admin" }),
    );

    const updated = await createRepositories(mongo.db).users.byEmailWithHash(
      "sara@example.com",
    );
    expect(updated?.user.displayName).toBe("Sara Rossi");
    expect(updated?.user.role).toBe("admin");

    // `createdAt` is written once: a password changed today must not make the account
    // look as if it was opened today.
    await expect(createdAtOf("sara@example.com")).resolves.toStrictEqual(
      opened,
    );
  });

  it("refuses an address that is not one, before touching Mongo", async () => {
    expect(
      await rejectionOf({ email: "sara-chiocciola-example" }),
    ).toBeInstanceOf(CreateUserError);

    await expect(createRepositories(mongo.db).users.count()).resolves.toBe(0);
  });

  it("refuses a role the contract does not declare", async () => {
    expect(await rejectionOf({ role: "superadmin" })).toBeInstanceOf(
      CreateUserError,
    );

    await expect(createRepositories(mongo.db).users.count()).resolves.toBe(0);
  });

  it("refuses a password shorter than the login accepts", async () => {
    expect(await rejectionOf({ password: "corta" })).toBeInstanceOf(
      CreateUserError,
    );

    await expect(createRepositories(mongo.db).users.count()).resolves.toBe(0);
  });

  it("never repeats the password in the message it refuses with", async () => {
    const secret = "una-password-lunghissima-ma-con-email-sbagliata";

    const error = await rejectionOf({
      email: "non-un-indirizzo",
      password: secret,
    });

    expect(error).toBeInstanceOf(CreateUserError);
    expect(error instanceof Error ? error.message : "").not.toContain(secret);
  });

  it("fails instead of exiting quietly when Mongo is not there", async () => {
    await expect(
      createUser(
        {
          // A port nothing listens on, with a short enough selection window.
          mongoUri: "mongodb://127.0.0.1:1/?directConnection=true",
          dbName: "db_nutrevo_absent",
        },
        input(),
      ),
    ).rejects.toThrow();
  }, 30_000);
});

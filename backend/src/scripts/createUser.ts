/**
 * An account, as a command: asks for the credentials at the terminal, hashes the
 * password with `services/passwords.ts` and writes the user in `nv_users`.
 *
 *   npm run user:create          (from the root of the repository)
 *
 * It exists because there is no sign up endpoint, and there should not be one: the
 * domain is «ask for an evaluation», not «open an account». Without this command
 * `nv_users` stays empty, which means no login, no favourites, no history, no review
 * edit — and no administrator to approve one from the admin panel.
 *
 * Run twice on the same address it rewrites the account rather than failing, which is
 * what an operator who has forgotten the password needs; the command then says that
 * the password has changed, and `createdAt` stays the day the account was opened.
 *
 * The credentials are asked at the terminal and read from nowhere else, exactly like
 * `tools/stack mongo-init`. They are not taken from an argument of the command line on
 * purpose: an argument ends up in the shell history and in the process list, where
 * anyone on the machine can read it. Without a terminal the command stops with exit
 * code 2 instead of looking for them somewhere else.
 *
 * Shaped like `runSeed.ts` next door: `createUser` is everything except the glue
 * below it, so a test can exercise the whole write against `mongodb-memory-server`
 * without a process, a terminal or a real Mongo.
 *
 * Nothing here prints the password, the hash, or the connection string — the last one
 * carries the password of `nutrevo_app`. The database name is enough to tell an
 * operator where the account went.
 */
import { createInterface } from "node:readline/promises";
import { resolve } from "node:path";
import { Writable } from "node:stream";
import { pathToFileURL } from "node:url";
import {
  LoginRequestSchema,
  SessionUserSchema,
  type z,
} from "@nutrevo/contracts";
import { MongoClient } from "mongodb";
import { ConfigError, loadConfig, type AppConfig } from "../config.js";
import { ensureIndexes } from "../plugins/indexes.js";
import { createRepositories, type SavedUser } from "../repositories/index.js";
import { hashPassword } from "../services/passwords.js";

/** Where the account is written. */
export interface CreateUserRunOptions {
  /** The whole connection string. Holds the password: never log it as it is. */
  readonly mongoUri: string;
  readonly dbName: string;
}

/**
 * What the operator typed, before anything has checked it.
 *
 * Every field is a plain string: the checking is the job of the schema below, which is
 * the contract itself, so «is this a valid address» and «is this a role» are answered
 * in the one place that also answers them for the API.
 */
export interface CreateUserInput {
  readonly email: string;
  readonly displayName: string;
  readonly role: string;
  readonly password: string;
}

/**
 * The account as the contracts describe it, plus the password rule the login already
 * declares.
 *
 * `SessionUser` without its `id` is exactly «email, display name, role», each with the
 * check the API applies; `LoginRequest.password` carries the minimum length a password
 * must have to be usable at `POST /api/auth/login`. Writing a regular expression here
 * would be writing a second, quietly different, set of rules.
 */
const CreateUserInputSchema = SessionUserSchema.omit({
  id: true,
  // The two the command does not ask for: it always opens an account with a
  // password and no provider linked to it, which is what the repository writes.
  hasPassword: true,
  linkedProviders: true,
}).extend({
  password: LoginRequestSchema.shape.password,
});

/**
 * What happened to the account, in the words the command prints: the user, and
 * whether the address was new. Run twice on the same address, the second run rewrites
 * the password and `created` is `false`.
 */
export type CreateUserOutcome = SavedUser;

/**
 * Something the operator can fix, said in one sentence.
 *
 * It never carries the password, the hash, or any value that was typed: a message of
 * this class is printed and may end up in a terminal scrollback.
 */
export class CreateUserError extends Error {
  public override readonly name = "CreateUserError";

  constructor(message: string) {
    super(message);
  }
}

/** The complaints of the schema, as lines an operator can act on. */
function issuesOf(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
    .join("; ");
}

/**
 * Validates, connects, writes the account, closes.
 *
 * The indexes come first for the same reason they do in `runSeed`: on a database that
 * `tools/stack mongo-init` has just created there is no index yet, and the unique one
 * on `email` is what keeps a second run from writing a second account with the same
 * address. `ensureIndexes` is idempotent, so it costs nothing when the service has
 * already booted on this database.
 */
export async function createUser(
  options: CreateUserRunOptions,
  input: CreateUserInput,
): Promise<CreateUserOutcome> {
  const parsed = CreateUserInputSchema.safeParse(input);
  if (!parsed.success) {
    throw new CreateUserError(
      `The account cannot be created — ${issuesOf(parsed.error)}`,
    );
  }

  const { email, displayName, role, password } = parsed.data;

  const client = await MongoClient.connect(options.mongoUri, {
    // The same ceiling the service and the seed use: a command that cannot reach Mongo
    // must say so in ten seconds, not hang on the default thirty.
    serverSelectionTimeoutMS: 10_000,
  });

  try {
    const db = client.db(options.dbName);
    await ensureIndexes(db);
    const repositories = createRepositories(db);

    // `upsertCredentialsByEmail`, not `ensureByEmail`: running the command again on an
    // address that is already there must change the password, because the operator who
    // runs it is usually the one who has forgotten it. `createdAt` stays what it was.
    //
    // Awaited, not returned: `return somePromise` inside a `try` runs the `finally`
    // first, so the connection would be closed while the write is still in flight —
    // which the driver answers with «Cannot use a session that has ended».
    const saved = await repositories.users.upsertCredentialsByEmail({
      email,
      displayName,
      role,
      passwordHash: await hashPassword(password),
    });

    return saved;
  } finally {
    await client.close();
  }
}

/** Asks one question at a time, with the answer echoed or not. */
interface Prompter {
  /** A question whose answer appears as it is typed. */
  ask(label: string): Promise<string>;
  /** A question whose answer does not appear at all. */
  askSecret(label: string): Promise<string>;
  close(): void;
}

/**
 * A terminal that can stop echoing.
 *
 * `readline` writes what it reads to the stream it was given, so the stream given to
 * it is one of ours: while `silent` it drops everything instead of forwarding it to
 * the real output, and the password never appears on screen — not while it is typed,
 * not in the scrollback afterwards. The label is written straight to stdout, past the
 * gate, so the question is visible while the answer is not.
 *
 * No dependency for this: the trick is four lines of the standard library, and a
 * password prompt is not a reason to add a package that can read one.
 */
function createPrompter(): Prompter {
  let silent = false;

  const output = new Writable({
    write(
      chunk: Buffer | string,
      _encoding: BufferEncoding,
      callback: (error?: Error | null) => void,
    ) {
      if (!silent) {
        process.stdout.write(chunk);
      }
      callback();
    },
  });

  const rl = createInterface({
    input: process.stdin,
    output,
    // `terminal: true` is what makes readline echo, and therefore what there is to
    // switch off: with the gate above closed there is nothing left to echo to.
    terminal: true,
  });

  async function question(label: string, hidden: boolean): Promise<string> {
    process.stdout.write(label);
    silent = hidden;
    try {
      const answer = await rl.question("");
      // A visible answer is trimmed, because a stray space in an address or a role is
      // a typo. A password is not: trimming it would quietly store something other
      // than what was typed, and the login would then fail for no visible reason.
      return hidden ? answer : answer.trim();
    } finally {
      silent = false;
      if (hidden) {
        // The newline of the Enter key went through the closed gate too.
        process.stdout.write("\n");
      }
    }
  }

  return {
    ask: (label) => question(label, false),
    askSecret: (label) => question(label, true),
    close: () => {
      rl.close();
    },
  };
}

/**
 * Stops the command with one readable sentence and the exit code that says it failed.
 *
 * No stack: this command fails because the environment is not configured, because
 * Mongo is not answering, or because what was typed is not usable — and for any of
 * those a stack is noise in front of the fix.
 */
function die(lines: readonly string[], code: 1 | 2): never {
  for (const line of lines) {
    process.stderr.write(`nutrevo-user-create: ${line}\n`);
  }
  process.exit(code);
}

/** The message of an error, without the stack and without anything secret. */
function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** How many times the confirmation may disagree before the command gives up. */
const PASSWORD_ATTEMPTS = 3;

/** Asks for the password twice, until the two agree. */
async function askPassword(prompter: Prompter): Promise<string> {
  for (let attempt = 1; attempt <= PASSWORD_ATTEMPTS; attempt += 1) {
    const password = await prompter.askSecret("password (not shown): ");
    const confirmation = await prompter.askSecret("confirm the password: ");

    if (password === confirmation) {
      return password;
    }

    process.stderr.write(
      `nutrevo-user-create: the two passwords do not match${
        attempt < PASSWORD_ATTEMPTS ? ", try again" : ""
      }.\n`,
    );
  }

  die(["The two passwords never matched."], 1);
}

/** Reads the environment, asks, writes, reports. */
async function main(): Promise<void> {
  // Without a terminal there is nowhere to ask, and the answer is not to be found
  // anywhere else: not in a file, not in an argument, not in the environment.
  if (process.stdin.isTTY !== true || process.stdout.isTTY !== true) {
    die(
      [
        "This command needs a terminal: it asks for the credentials and reads them from nowhere else.",
        "Run `npm run user:create` from an interactive shell.",
      ],
      2,
    );
  }

  let config: AppConfig;
  try {
    config = loadConfig();
  } catch (error) {
    die(
      [
        error instanceof ConfigError
          ? error.message
          : "The environment could not be read",
        "infra/.env holds the connection: run `tools/stack up` if it does not exist yet.",
      ],
      1,
    );
  }

  const prompter = createPrompter();
  let input: CreateUserInput;
  try {
    const email = await prompter.ask("email: ");
    const displayName = await prompter.ask("display name: ");
    const role = await prompter.ask("role (user or admin): ");
    const password = await askPassword(prompter);
    input = { email, displayName, role, password };
  } finally {
    prompter.close();
  }

  let outcome: CreateUserOutcome;
  try {
    outcome = await createUser(
      { mongoUri: config.mongoUri, dbName: config.mongoDbName },
      input,
    );
  } catch (error) {
    if (error instanceof CreateUserError) {
      die([error.message], 1);
    }

    die(
      [
        `Mongo did not answer for database ${config.mongoDbName}.`,
        "Check it with `tools/stack status`; the shared container casita-mongodb must be running.",
        "If the user nutrevo_app does not exist yet, run `tools/stack mongo-init` (it asks for the root password at the terminal).",
        `Driver said: ${reasonOf(error)}`,
      ],
      1,
    );
  }

  // Email, display name and role: nothing else. Never the password, never the hash,
  // never the connection string.
  //
  // An update says out loud that the password has changed: whoever ran the command to
  // get back in after forgetting it must read it in black and white, and whoever ran
  // it by mistake on an address already in use must find out now, not at the next
  // login of somebody else.
  process.stdout.write(
    `nutrevo-user-create: ${config.mongoDbName} — ` +
      `${
        outcome.created
          ? "account created"
          : "account updated, the password has been changed"
      }: ` +
      `${outcome.user.email} (${outcome.user.displayName}, ${outcome.user.role})\n`,
  );
}

/** Asking and writing belong to the process, so they only happen when this file is run. */
const entryPoint = process.argv[1];
if (
  entryPoint !== undefined &&
  pathToFileURL(resolve(entryPoint)).href === import.meta.url
) {
  await main();
}

/**
 * The seed as a command: opens Mongo, creates the indexes, writes the sample
 * catalogue, says what it wrote and closes.
 *
 *   npm run seed                 (from the root of the repository)
 *
 * It lives apart from `seed.ts` on purpose. `seed.ts` is a library — the tests import
 * it — and a module that connects to Mongo the moment it is imported is a module no
 * test can import safely. The connecting, the printing and the exit code belong to a
 * process, so they live in a file that is a process.
 *
 * `runSeed` is everything except the three lines of glue below it, which is why the
 * test can exercise the command against `mongodb-memory-server` without spawning one.
 *
 * Nothing here prints the connection string: it carries the password of
 * `nutrevo_app`. The database name is enough to tell an operator where the documents
 * went.
 */
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { MongoClient } from "mongodb";
import { ConfigError, loadConfig, type AppConfig } from "../config.js";
import { ensureIndexes } from "../plugins/indexes.js";
import { createRepositories } from "../repositories/index.js";
import { seed, type SeedSummary } from "./seed.js";

/** Where the seed writes. */
export interface SeedRunOptions {
  /** The whole connection string. Holds the password: never log it as it is. */
  readonly mongoUri: string;
  readonly dbName: string;
}

/**
 * Connects, makes sure the indexes are there, seeds, and closes.
 *
 * The indexes come first, and it matters: a database that `tools/stack mongo-init`
 * has just created has its collections but no index, because the indexes are created
 * by the service at boot. Seeding before them would write the catalogue past the
 * unique index on `barcode` and the one on `code`, which are exactly what makes a
 * second run an update instead of a duplicate. `ensureIndexes` is idempotent, so
 * running it here costs nothing when the service has already run.
 */
export async function runSeed(options: SeedRunOptions): Promise<SeedSummary> {
  const client = await MongoClient.connect(options.mongoUri, {
    // The same ceiling the service uses: a seed that cannot reach Mongo must say so
    // in ten seconds, not hang on the default thirty.
    serverSelectionTimeoutMS: 10_000,
  });

  try {
    const db = client.db(options.dbName);
    await ensureIndexes(db);
    return await seed(createRepositories(db));
  } finally {
    await client.close();
  }
}

/**
 * Stops the command with one readable sentence and the exit code that says it failed.
 *
 * No stack: a seed fails because the environment is not configured or because Mongo is
 * not answering, and for either of those a stack is noise in front of the fix.
 */
function die(lines: readonly string[]): never {
  for (const line of lines) {
    process.stderr.write(`nutrevo-seed: ${line}\n`);
  }
  process.exit(1);
}

/** The message of an error, without the stack and without anything secret. */
function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Reads the environment, seeds, reports. */
async function main(): Promise<void> {
  let config: AppConfig;
  try {
    config = loadConfig();
  } catch (error) {
    die([
      error instanceof ConfigError
        ? error.message
        : "The environment could not be read",
      "infra/.env holds the connection: run `tools/stack up` if it does not exist yet.",
    ]);
  }

  let summary: SeedSummary;
  try {
    summary = await runSeed({
      mongoUri: config.mongoUri,
      dbName: config.mongoDbName,
    });
  } catch (error) {
    die([
      `Mongo did not answer for database ${config.mongoDbName}.`,
      "Check it with `tools/stack status`; the shared container casita-mongodb must be running.",
      "If the user nutrevo_app does not exist yet, run `tools/stack mongo-init` (it asks for the root password at the terminal).",
      `Driver said: ${reasonOf(error)}`,
    ]);
  }

  process.stdout.write(
    `nutrevo-seed: ${config.mongoDbName} — ` +
      `${String(summary.products)} products, ` +
      `${String(summary.evaluations)} evaluations, ` +
      `${String(summary.additives)} additives\n`,
  );
}

/** Seeding belongs to the process, so it only happens when this file is run. */
const entryPoint = process.argv[1];
if (
  entryPoint !== undefined &&
  pathToFileURL(resolve(entryPoint)).href === import.meta.url
) {
  await main();
}

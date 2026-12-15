/**
 * The connection to Mongo, the indexes, and the repositories built on top of it.
 *
 * `buildApp` can be handed a connection that is already open — that is how the tests
 * run against `mongodb-memory-server` without a port and without the real instance.
 * A connection the plugin did not open is a connection the plugin does not close.
 */
import type { Db, MongoClient } from "mongodb";
import { MongoClient as Client } from "mongodb";
import type { FastifyInstance } from "fastify";
import { ensureIndexes } from "./indexes.js";
import {
  createRepositories,
  type Repositories,
} from "../repositories/index.js";

/** A connection somebody else owns, handed to `buildApp`. */
export interface MongoConnection {
  readonly client: MongoClient;
  readonly db: Db;
}

/** What the plugin needs to know. */
export interface MongoPluginOptions {
  readonly uri: string;
  readonly dbName: string;
  /** An open connection to use instead of opening one. */
  readonly connection?: MongoConnection;
}

/** Opens the connection, or takes the one it was given. */
async function connect(
  options: MongoPluginOptions,
): Promise<{ connection: MongoConnection; owned: boolean }> {
  if (options.connection !== undefined) {
    return { connection: options.connection, owned: false };
  }

  const client = await Client.connect(options.uri, {
    // A boot that cannot reach Mongo must fail while it is booting, not at the first
    // request: ten seconds is long enough for a container that is still starting.
    serverSelectionTimeoutMS: 10_000,
  });

  return {
    connection: { client, db: client.db(options.dbName) },
    owned: true,
  };
}

/**
 * Connects, creates the indexes and decorates the instance with `db` and
 * `repositories`.
 */
export async function registerMongo(
  app: FastifyInstance,
  options: MongoPluginOptions,
): Promise<void> {
  const { connection, owned } = await connect(options);
  const repositories: Repositories = createRepositories(connection.db);

  const created = await ensureIndexes(connection.db);
  app.log.info({ indexes: created }, "mongo indexes are in place");

  app.decorate("mongo", connection);
  app.decorate("db", connection.db);
  app.decorate("repositories", repositories);

  app.addHook("onClose", async () => {
    if (owned) {
      await connection.client.close();
    }
  });
}

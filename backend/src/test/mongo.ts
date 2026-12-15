/**
 * Mongo in memory, for the tests.
 *
 * Never the real instance: a unit test that could reach `db_nutrevo` is a unit test
 * that can destroy it. Each test file gets a server of its own and a throwaway
 * database, so two files can run at the same time without seeing each other.
 */
import { MongoClient } from "mongodb";
import { MongoMemoryReplSet } from "mongodb-memory-server";
import type { Db } from "mongodb";

/** A Mongo that lives only as long as the test file does. */
export interface TestMongo {
  readonly client: MongoClient;
  readonly db: Db;
  /**
   * The connection string of this server, `directConnection=true` included, for the
   * few tests that open a connection of their own instead of reusing `db` — the seed
   * command, which is given a uri and a database name exactly as the real one is.
   */
  readonly uri: string;
  /** Empties every collection, so one test cannot be read by the next. */
  clear(): Promise<void>;
  stop(): Promise<void>;
}

/** The name of a throwaway database, different at every call. */
function throwawayName(): string {
  return `nv_test_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Starts a Mongo in memory and connects to it.
 *
 * A replica set of one member, not a standalone: the real instance is a replica set
 * too, so a test cannot pass here and fail there on a feature that needs one.
 */
export async function startTestMongo(): Promise<TestMongo> {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
  });

  // `directConnection=true` in the string, not only in the options, so a test can
  // hand the very same uri to code that takes nothing but a uri. Built through `URL`
  // because the server is free to hand back a uri that already carries a query.
  const parsed = new URL(replSet.getUri());
  parsed.searchParams.set("directConnection", "true");
  const uri = parsed.toString();
  const client = await MongoClient.connect(uri);
  const db = client.db(throwawayName());

  return {
    client,
    db,
    uri,

    async clear() {
      const collections = await db.collections();
      for (const collection of collections) {
        await collection.deleteMany({});
      }
    },

    async stop() {
      await db.dropDatabase();
      await client.close();
      await replSet.stop();
    },
  };
}

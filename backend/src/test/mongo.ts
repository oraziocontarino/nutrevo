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

  const client = await MongoClient.connect(replSet.getUri(), {
    directConnection: true,
  });
  const db = client.db(throwawayName());

  return {
    client,
    db,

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

/**
 * The seed as a command.
 *
 * `seed.test.ts` next door proves the data; this one proves that something actually
 * runs. The defect it exists for is the one `npm run seed` had: a script that pointed
 * at a module with no entry point, so the command printed nothing, wrote nothing and
 * exited 0. A test that calls `seed(repositories)` cannot see that — it never goes
 * through the connecting, the indexes or the exit code.
 *
 * It exercises `runSeed`, which is everything the command does except its three lines
 * of glue, against `mongodb-memory-server`: the connection, the indexes, the writes
 * and the summary. Spawning `tsx` in a subprocess would have covered those three lines
 * too, at the cost of a process, a compile and a dependency on `tsx` being installed
 * inside a unit test — too much for too little.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { INDEX_DECLARATIONS } from "../plugins/indexes.js";
import { createRepositories } from "../repositories/index.js";
import { startTestMongo, type TestMongo } from "../test/mongo.js";
import { runSeed } from "./runSeed.js";
import { SEED_PRODUCTS } from "./seed.js";

let mongo: TestMongo;

beforeAll(async () => {
  mongo = await startTestMongo();
}, 120_000);

afterAll(async () => {
  await mongo.stop();
});

beforeEach(async () => {
  await mongo.clear();
});

describe("runSeed", () => {
  it("connects on its own and writes the catalogue", async () => {
    const summary = await runSeed({
      mongoUri: mongo.uri,
      dbName: mongo.db.databaseName,
    });

    expect(summary.products).toBe(SEED_PRODUCTS.length);
    expect(summary.evaluations).toBe(SEED_PRODUCTS.length);
    expect(summary.additives).toBeGreaterThan(0);

    const repositories = createRepositories(mongo.db);
    await expect(repositories.products.count()).resolves.toBe(summary.products);
    await expect(repositories.evaluations.count()).resolves.toBe(
      summary.evaluations,
    );
    await expect(repositories.additives.count()).resolves.toBe(
      summary.additives,
    );
  });

  it("creates the indexes first, so it can run on a database no service has booted on", async () => {
    await runSeed({ mongoUri: mongo.uri, dbName: mongo.db.databaseName });

    // The unique index on `barcode` is the one the idempotence rests on: without it a
    // second run would duplicate the catalogue instead of updating it.
    const names = await mongo.db
      .collection("nv_products")
      .indexes()
      .then((indexes) => indexes.map((index) => index.name));

    for (const declaration of INDEX_DECLARATIONS) {
      if (declaration.collection === "nv_products") {
        expect(names).toContain(declaration.name);
      }
    }
  });

  it("is idempotent, command included", async () => {
    const first = await runSeed({
      mongoUri: mongo.uri,
      dbName: mongo.db.databaseName,
    });
    const second = await runSeed({
      mongoUri: mongo.uri,
      dbName: mongo.db.databaseName,
    });

    expect(second).toStrictEqual(first);

    const repositories = createRepositories(mongo.db);
    await expect(repositories.products.count()).resolves.toBe(first.products);
    await expect(repositories.evaluations.count()).resolves.toBe(
      first.evaluations,
    );
    await expect(repositories.additives.count()).resolves.toBe(first.additives);
  });

  it("fails instead of exiting quietly when Mongo is not there", async () => {
    await expect(
      runSeed({
        // A port nothing listens on, with a short enough selection window.
        mongoUri: "mongodb://127.0.0.1:1/?directConnection=true",
        dbName: "db_nutrevo_absent",
      }),
    ).rejects.toThrow();
  }, 30_000);
});

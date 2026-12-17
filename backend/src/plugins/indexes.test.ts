import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { IndexDescription } from "mongodb";
import { startTestMongo, type TestMongo } from "../test/mongo.js";
import { COLLECTIONS } from "../repositories/collections.js";
import { INDEX_DECLARATIONS, ensureIndexes } from "./indexes.js";

let mongo: TestMongo;

beforeAll(async () => {
  mongo = await startTestMongo();
}, 120_000);

afterAll(async () => {
  await mongo.stop();
});

/** The indexes of a collection, by name. */
async function indexesOf(
  collection: string,
): Promise<Map<string, IndexDescription>> {
  const listed = await mongo.db.collection(collection).indexes();
  return new Map(
    listed.map((index) => [
      typeof index["name"] === "string" ? index["name"] : "",
      index,
    ]),
  );
}

describe("ensureIndexes", () => {
  it("creates every declared index", async () => {
    const created = await ensureIndexes(mongo.db);
    expect(created).toBe(INDEX_DECLARATIONS.length);

    for (const declaration of INDEX_DECLARATIONS) {
      const indexes = await indexesOf(declaration.collection);
      expect(
        indexes.has(declaration.name),
        `${declaration.collection}.${declaration.name} is missing`,
      ).toBe(true);
    }
  });

  it("can be run again without breaking anything", async () => {
    await ensureIndexes(mongo.db);
    const before = await indexesOf(COLLECTIONS.products);

    await expect(ensureIndexes(mongo.db)).resolves.toBe(
      INDEX_DECLARATIONS.length,
    );

    const after = await indexesOf(COLLECTIONS.products);
    expect([...after.keys()].sort()).toStrictEqual([...before.keys()].sort());
  });

  it("makes the barcode index unique and sparse, so products without one still fit", async () => {
    await ensureIndexes(mongo.db);
    const indexes = await indexesOf(COLLECTIONS.products);
    const barcode = indexes.get("nv_products_barcode_unique");

    expect(barcode?.["unique"]).toBe(true);
    expect(barcode?.["sparse"]).toBe(true);
  });

  it("gives the short lived collections a ttl", async () => {
    await ensureIndexes(mongo.db);

    const sessions = await indexesOf(COLLECTIONS.sessions);
    expect(
      sessions.get("nv_sessions_expires_ttl")?.["expireAfterSeconds"],
    ).toBe(0);

    const lookups = await indexesOf(COLLECTIONS.lookups);
    expect(
      lookups.get("nv_lookups_expires_ttl")?.["expireAfterSeconds"],
    ).toBeDefined();
  });

  it("refuses two products with the same barcode", async () => {
    await ensureIndexes(mongo.db);
    const products = mongo.db.collection(COLLECTIONS.products);
    await products.deleteMany({});

    await products.insertOne({ barcode: "8012345678907", brand: "A" });
    await expect(
      products.insertOne({ barcode: "8012345678907", brand: "B" }),
    ).rejects.toThrow();

    await products.deleteMany({});
  });

  it("names every index, which is what makes creating them twice a no-op", () => {
    const names = INDEX_DECLARATIONS.map(
      (declaration) => `${declaration.collection}.${declaration.name}`,
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it("declares every collection it touches with the nv_ prefix", () => {
    for (const declaration of INDEX_DECLARATIONS) {
      expect(declaration.collection.startsWith("nv_")).toBe(true);
    }
  });
});

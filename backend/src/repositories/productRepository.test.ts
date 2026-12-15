import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ProductSchema } from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { aProduct } from "../test/factories.js";
import { startTestMongo, type TestMongo } from "../test/mongo.js";
import { COLLECTIONS } from "./collections.js";
import {
  createProductRepository,
  type ProductRepository,
} from "./productRepository.js";

let mongo: TestMongo;
let products: ProductRepository;

beforeAll(async () => {
  mongo = await startTestMongo();
  products = createProductRepository(mongo.db);
}, 120_000);

afterAll(async () => {
  await mongo.stop();
});

beforeEach(async () => {
  await mongo.clear();
  await ensureIndexes(mongo.db);
});

describe("the border between _id and id", () => {
  it("answers a type of the contract, never a mongo document", async () => {
    const stored = await products.insert(aProduct());

    expect(() => ProductSchema.parse(stored)).not.toThrow();
    expect(Object.keys(stored)).not.toContain("_id");
    expect(stored.id).toMatch(/^[0-9a-f]{24}$/);
  });

  it("finds back what it stored, by that same id", async () => {
    const stored = await products.insert(aProduct());
    const read = await products.byId(stored.id);

    expect(read?.id).toBe(stored.id);
    expect(read?.brand).toBe(stored.brand);
  });

  it("reads the stored document as the contract, dates included", async () => {
    const stored = await products.insert(aProduct());
    const raw = await mongo.db
      .collection(COLLECTIONS.products)
      .findOne({ brand: stored.brand });

    // Mongo keeps a Date, so a TTL or a range query can read it; the contract
    // carries the ISO string. Both are true at the same time, on purpose.
    expect(raw?.["createdAt"]).toBeInstanceOf(Date);
    expect(stored.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("answers null for an identifier that is not an object id, without throwing", async () => {
    await expect(products.byId("not-an-object-id")).resolves.toBeNull();
  });
});

describe("upsertByIdentity", () => {
  it("writes one product however many times it is run", async () => {
    const product = aProduct({ barcode: "8012345678903" });

    const first = await products.upsertByIdentity(product);
    const second = await products.upsertByIdentity(product);

    expect(second.id).toBe(first.id);
    await expect(products.count()).resolves.toBe(1);
  });

  it("matches on brand and name when there is no barcode", async () => {
    const product = aProduct();

    await products.upsertByIdentity(product);
    await products.upsertByIdentity(product);

    await expect(products.count()).resolves.toBe(1);
  });
});

describe("list", () => {
  beforeEach(async () => {
    await products.insert(aProduct({ brand: "Alfa", name: "Uno" }));
    await products.insert(
      aProduct({ brand: "Beta", name: "Due", species: "cat" }),
    );
    await products.insert(aProduct({ brand: "Gamma", name: "Tre" }));
  });

  it("pages, and says how many pages there are", async () => {
    const page = await products.list({ page: 1, pageSize: 2 });

    expect(page.items).toHaveLength(2);
    expect(page.meta).toStrictEqual({
      page: 1,
      pageSize: 2,
      total: 3,
      totalPages: 2,
    });
  });

  it("filters by species", async () => {
    const page = await products.list({ page: 1, pageSize: 20, species: "cat" });

    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.brand).toBe("Beta");
  });

  it("searches free text over brand and name", async () => {
    const page = await products.list({
      page: 1,
      pageSize: 20,
      search: "Gamma",
    });

    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.brand).toBe("Gamma");
  });

  it("answers an empty page rather than an error when nothing matches", async () => {
    const page = await products.list({
      page: 1,
      pageSize: 20,
      search: "pastasciutta",
    });

    expect(page.items).toStrictEqual([]);
    expect(page.meta.total).toBe(0);
    expect(page.meta.totalPages).toBe(0);
  });
});

describe("byBarcode", () => {
  it("finds the product a scan landed on", async () => {
    const stored = await products.insert(
      aProduct({ barcode: "8012345678903" }),
    );

    await expect(products.byBarcode("8012345678903")).resolves.toMatchObject({
      id: stored.id,
    });
    await expect(products.byBarcode("0000000000000")).resolves.toBeNull();
  });
});

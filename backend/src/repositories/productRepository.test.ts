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

    expect(second?.id).toBe(first?.id);
    expect(first).not.toBeNull();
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

/**
 * The filters of `listProducts`, and the one thing that makes them worth a test:
 * they are conditions of the **Mongo query**, not a sieve applied to what came back.
 * A filter applied after the paging hands out pages of the wrong size and a `total`
 * that does not match them — a defect that only shows up once the catalogue is
 * bigger than one page, which is to say in production.
 */
describe("the filters of the catalogue", () => {
  beforeEach(async () => {
    await products.insert(
      aProduct({
        brand: "Uno",
        name: "Secco adulto gatto sterilizzato",
        species: "cat",
        form: "dry",
        lifeStage: "adult",
        category: "dry_complete",
        targets: ["neutered", "indoor"],
      }),
    );
    await products.insert(
      aProduct({
        brand: "Due",
        name: "Umido adulto gatto",
        species: "cat",
        form: "wet",
        lifeStage: "adult",
        category: "wet_complete",
        targets: ["neutered"],
      }),
    );
    await products.insert(
      aProduct({
        brand: "Tre",
        name: "Secco cucciolo cane",
        species: "dog",
        form: "dry",
        lifeStage: "puppy_kitten",
        category: "dry_complete",
        targets: [],
      }),
    );
  });

  /** The brands of a page, which is the shortest way to say which products came. */
  function brandsOf(page: { items: { brand: string }[] }): string[] {
    return page.items.map((item) => item.brand).sort();
  }

  it("keeps only one form", async () => {
    const page = await products.list({ page: 1, pageSize: 20, form: "wet" });
    expect(brandsOf(page)).toStrictEqual(["Due"]);
  });

  it("keeps only one life stage", async () => {
    const page = await products.list({
      page: 1,
      pageSize: 20,
      lifeStage: "puppy_kitten",
    });
    expect(brandsOf(page)).toStrictEqual(["Tre"]);
  });

  it("keeps only one category", async () => {
    const page = await products.list({
      page: 1,
      pageSize: 20,
      category: "dry_complete",
    });
    expect(brandsOf(page)).toStrictEqual(["Tre", "Uno"]);
  });

  it("combines two filters with AND", async () => {
    const page = await products.list({
      page: 1,
      pageSize: 20,
      species: "cat",
      form: "dry",
    });
    expect(brandsOf(page)).toStrictEqual(["Uno"]);
  });

  it("keeps a product that carries one of the targets asked for", async () => {
    const page = await products.list({
      page: 1,
      pageSize: 20,
      targets: ["neutered"],
    });
    expect(brandsOf(page)).toStrictEqual(["Due", "Uno"]);
  });

  it("combines several targets with AND, not with OR", async () => {
    const page = await products.list({
      page: 1,
      pageSize: 20,
      targets: ["neutered", "indoor"],
    });

    // «Due» claims `neutered` and not `indoor`: with an OR it would be here, and
    // the filter would be answering a question nobody asked.
    expect(brandsOf(page)).toStrictEqual(["Uno"]);
  });

  it("answers an empty page for a combination nothing matches", async () => {
    const page = await products.list({
      page: 1,
      pageSize: 20,
      species: "dog",
      targets: ["hairball"],
    });

    expect(page.items).toStrictEqual([]);
    expect(page.meta.total).toBe(0);
  });

  it("pages what the filter kept, not what the collection holds", async () => {
    // A fourth cat, so the filter keeps three of four products and the pages of two
    // are a page of two and a page of one.
    await products.insert(
      aProduct({
        brand: "Quattro",
        name: "Snack gatto",
        species: "cat",
        form: "treat",
        lifeStage: "all",
        category: "treats",
        targets: [],
      }),
    );

    const first = await products.list({ page: 1, pageSize: 2, species: "cat" });
    const second = await products.list({
      page: 2,
      pageSize: 2,
      species: "cat",
    });

    expect(first.meta.total).toBe(3);
    expect(first.meta.totalPages).toBe(2);
    expect(first.items).toHaveLength(2);
    expect(second.items).toHaveLength(1);

    // And the two pages are three different products, not three of four: a filter
    // applied after the paging would have left a page short and the total wrong.
    expect([...brandsOf(first), ...brandsOf(second)].sort()).toStrictEqual([
      "Due",
      "Quattro",
      "Uno",
    ]);
  });
});

/**
 * The regression that `npm run verify` could not see.
 *
 * Every factory of the tests and of the seed was updated together with the schema, so
 * they all produce documents of today's shape and no test ever read one of
 * yesterday's. The deployment did: the ten products of `db_nutrevo` had been written
 * before `targets` existed, and `GET /api/products` answered 500 on all of them.
 *
 * So these documents are written **by hand**, straight into the collection, in the
 * shape the catalogue actually holds. A factory must never be allowed to repair them.
 */
describe("a document written before the contract grew", () => {
  /** The product as it was stored before `targets` was a field. */
  async function insertLegacyProduct(
    overrides: Record<string, unknown> = {},
  ): Promise<void> {
    const { targets: _targets, ...withoutTargets } = aProduct();
    await mongo.db.collection(COLLECTIONS.products).insertOne({
      ...withoutTargets,
      createdAt: new Date("2026-01-02T03:04:05.000Z"),
      updatedAt: new Date("2026-01-02T03:04:05.000Z"),
      ...overrides,
    });
  }

  it("is read, and its missing targets mean «none declared»", async () => {
    await insertLegacyProduct();

    const page = await products.list({ page: 1, pageSize: 10 });

    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.targets).toStrictEqual([]);
    expect(() => ProductSchema.parse(page.items[0])).not.toThrow();
  });

  it("is read by identifier too, not only by the list", async () => {
    await insertLegacyProduct({ brand: "Vecchio" });
    const raw = await mongo.db
      .collection(COLLECTIONS.products)
      .findOne({ brand: "Vecchio" });
    const id = String(raw?.["_id"]);

    await expect(products.byId(id)).resolves.toMatchObject({
      brand: "Vecchio",
      targets: [],
    });
  });

  it("is kept out of a filter on a target, instead of failing the whole page", async () => {
    await insertLegacyProduct();
    await products.insert(
      aProduct({ brand: "Nuovo", targets: ["neutered", "indoor"] }),
    );

    const filtered = await products.list({
      page: 1,
      pageSize: 10,
      targets: ["neutered"],
    });

    expect(filtered.items.map((item) => item.brand)).toStrictEqual(["Nuovo"]);
  });
});

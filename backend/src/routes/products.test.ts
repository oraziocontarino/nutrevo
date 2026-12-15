import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  EvaluationSchema,
  ListProductsResponseSchema,
  ProblemSchema,
  ProductSchema,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { aProduct, anEvaluation } from "../test/factories.js";
import { startTestApp, type TestApp } from "../test/app.js";

let harness: TestApp;

beforeAll(async () => {
  harness = await startTestApp();
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  // The text index is dropped with the data on some paths; putting it back keeps
  // each test independent of the order it runs in.
  await ensureIndexes(harness.mongo.db);
});

/** Three products that differ in what the tests filter on. */
async function seedThree(): Promise<void> {
  const { products } = harness.app.repositories;

  await products.insert(
    aProduct({ brand: "Buona Crocchetta", name: "Adult Chicken & Rice" }),
  );
  await products.insert(
    aProduct({
      brand: "Casa Felina",
      name: "Sterilised Tonno",
      species: "cat",
      barcode: "8034567890136",
    }),
  );
  await products.insert(
    aProduct({ brand: "Valle Verde", name: "Senior Salmone", species: "dog" }),
  );
}

describe("listProducts", () => {
  it("answers a public caller with no token at all", async () => {
    await seedThree();

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products",
    });

    expect(response.statusCode).toBe(200);
    const page = ListProductsResponseSchema.parse(response.json());
    expect(page.items).toHaveLength(3);
    expect(page.meta.total).toBe(3);
  });

  it("never lets _id out", async () => {
    await seedThree();

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products",
    });

    expect(response.body).not.toContain("_id");
    for (const item of ListProductsResponseSchema.parse(response.json())
      .items) {
      expect(item.id).toMatch(/^[0-9a-f]{24}$/);
    }
  });

  it("pages", async () => {
    await seedThree();

    const first = await harness.app.inject({
      method: "GET",
      url: "/api/products?page=1&pageSize=2",
    });
    const second = await harness.app.inject({
      method: "GET",
      url: "/api/products?page=2&pageSize=2",
    });

    const firstPage = ListProductsResponseSchema.parse(first.json());
    const secondPage = ListProductsResponseSchema.parse(second.json());

    expect(firstPage.items).toHaveLength(2);
    expect(secondPage.items).toHaveLength(1);
    expect(firstPage.meta.totalPages).toBe(2);
    expect(firstPage.items.map((item) => item.id)).not.toContain(
      secondPage.items[0]?.id,
    );
  });

  it("filters by species", async () => {
    await seedThree();

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products?species=cat",
    });

    const page = ListProductsResponseSchema.parse(response.json());
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.brand).toBe("Casa Felina");
  });

  it("searches the free text over brand and name", async () => {
    await seedThree();

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products?search=salmone",
    });

    const page = ListProductsResponseSchema.parse(response.json());
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.name).toBe("Senior Salmone");
  });

  it("answers an empty page, not an error, when nothing matches", async () => {
    await seedThree();

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products?search=pastasciutta",
    });

    expect(response.statusCode).toBe(200);
    const page = ListProductsResponseSchema.parse(response.json());
    expect(page.items).toStrictEqual([]);
    expect(page.meta.total).toBe(0);
  });

  it("filters on the claims of the label, read from one comma separated parameter", async () => {
    const { products } = harness.app.repositories;
    await products.insert(
      aProduct({
        brand: "Casa Felina",
        name: "Indoor Sterilised",
        species: "cat",
        targets: ["neutered", "indoor"],
      }),
    );
    await products.insert(
      aProduct({
        brand: "Valle Verde",
        name: "Sterilised",
        species: "cat",
        targets: ["neutered"],
      }),
    );

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products?targets=neutered,indoor",
    });

    expect(response.statusCode).toBe(200);
    const page = ListProductsResponseSchema.parse(response.json());
    // AND, all the way from the query string: the label that claims only one of the
    // two is not an answer to «for a neutered cat *and* indoor».
    expect(page.items.map((item) => item.brand)).toStrictEqual(["Casa Felina"]);
  });

  it("refuses an unknown target instead of quietly dropping it", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products?targets=neutered,inventato",
    });

    // A filter that ignores what it did not understand answers a question nobody
    // asked, and the caller never finds out.
    expect(response.statusCode).toBe(422);
    expect(ProblemSchema.parse(response.json()).code).toBe("validation_failed");
  });

  it("filters on form, life stage and category together", async () => {
    const { products } = harness.app.repositories;
    await products.insert(
      aProduct({ brand: "Secco Adulto", form: "dry", lifeStage: "adult" }),
    );
    await products.insert(
      aProduct({
        brand: "Umido Adulto",
        name: "Umido",
        form: "wet",
        lifeStage: "adult",
        category: "wet_complete",
      }),
    );

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products?form=dry&lifeStage=adult&category=dry_complete",
    });

    const page = ListProductsResponseSchema.parse(response.json());
    expect(page.items.map((item) => item.brand)).toStrictEqual([
      "Secco Adulto",
    ]);
  });
});

describe("getProduct", () => {
  it("answers the product, without a token", async () => {
    const stored = await harness.app.repositories.products.insert(aProduct());

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/products/${stored.id}`,
    });

    expect(response.statusCode).toBe(200);
    expect(ProductSchema.parse(response.json()).id).toBe(stored.id);
    expect(response.body).not.toContain("_id");
  });

  it("answers product_not_found for an identifier that is not one", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products/not-an-object-id",
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe("product_not_found");
  });

  it("answers product_not_found for a product nobody stored", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products/6710f2b1c8a4e2b9d1f0a3c7",
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe("product_not_found");
  });
});

describe("getProductEvaluation", () => {
  it("answers the evaluation in force, without a token", async () => {
    const product = await harness.app.repositories.products.insert(aProduct());
    await harness.app.repositories.evaluations.insert(
      anEvaluation(product.id, product),
    );

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/products/${product.id}/evaluation`,
    });

    expect(response.statusCode).toBe(200);
    const evaluation = EvaluationSchema.parse(response.json());
    expect(evaluation.productId).toBe(product.id);
    expect(evaluation.criteria).toHaveLength(7);
    expect(response.body).not.toContain("_id");
  });

  it("answers evaluation_not_found for a product nobody judged", async () => {
    const product = await harness.app.repositories.products.insert(aProduct());

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/products/${product.id}/evaluation`,
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe(
      "evaluation_not_found",
    );
  });
});

/**
 * Alternatives and rankings: that they are ordered as promised, narrowed as promised,
 * and that neither of them recomputes anything.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  ListAlternativesResponseSchema,
  ListRankingCategoriesResponseSchema,
  ProblemSchema,
  RankingSchema,
  type Product,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { aProduct, anEvaluation, aRecipe } from "../test/factories.js";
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
  await ensureIndexes(harness.mongo.db);
});

/**
 * A product and its evaluation, with the score forced to a value.
 *
 * The forced score is what makes an ordering test readable; it is written straight
 * onto the stored evaluation, so the route still has nothing to compute.
 */
async function stored(
  overrides: Parameters<typeof aProduct>[0],
  overallScore: number,
): Promise<Product> {
  const product = await harness.app.repositories.products.insert(
    aProduct(overrides),
  );

  await harness.app.repositories.evaluations.insert({
    ...anEvaluation(product.id, product),
    overallScore,
  });

  return product;
}

describe("listProductAlternatives", () => {
  it("proposes the same species and category, better first, itself left out", async () => {
    const base = await stored({ brand: "Base", name: "Base Dry" }, 50);
    const best = await stored({ brand: "Alta", name: "Alta Dry" }, 90);
    const middling = await stored({ brand: "Media", name: "Media Dry" }, 70);
    // Worse: never proposed.
    await stored({ brand: "Bassa", name: "Bassa Dry" }, 30);
    // Another species, same category: not an alternative for a dog food.
    await stored({ brand: "Gatto", name: "Gatto Dry", species: "cat" }, 95);
    // Another category, same species: not an alternative either.
    await stored(
      { brand: "Umido", name: "Umido", form: "wet", category: "wet_complete" },
      95,
    );

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/products/${base.id}/alternatives`,
    });

    expect(response.statusCode).toBe(200);
    const page = ListAlternativesResponseSchema.parse(response.json());

    expect(page.items.map((item) => item.product.id)).toStrictEqual([
      best.id,
      middling.id,
    ]);
    expect(
      page.items.map((item) => item.evaluation.overallScore),
    ).toStrictEqual([90, 70]);
    // Every one of them says why, as a key and never as a sentence.
    for (const item of page.items) {
      expect(item.reasonKey).not.toBe("");
    }
  });

  it("is open, and answers product_not_found for a product nobody stored", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/products/6710f2b1c8a4e2b9d1f0a3c7/alternatives",
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe("product_not_found");
  });

  it("answers an empty page, not an error, when nothing is better", async () => {
    const base = await stored({ brand: "Cima", name: "Cima Dry" }, 99);

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/products/${base.id}/alternatives`,
    });

    expect(response.statusCode).toBe(200);
    const page = ListAlternativesResponseSchema.parse(response.json());
    expect(page.items).toStrictEqual([]);
    expect(page.meta.total).toBe(0);
  });

  it("says fewer_additives when that is what changed", async () => {
    const withAdditive = await harness.app.repositories.products.insert(
      aProduct({
        brand: "Con Additivi",
        name: "Con Additivi Dry",
        recipe: aRecipe({
          ingredients: [
            {
              name: "Carne fresca di pollo",
              position: 1,
              percentage: 32,
              category: "named_meat",
              isNamedSource: true,
            },
            {
              name: "BHA",
              position: 2,
              category: "preservative_artificial",
              isNamedSource: false,
            },
          ],
          declaredPercentageCoverage: 32,
        }),
      }),
    );
    await harness.app.repositories.evaluations.insert({
      ...anEvaluation(withAdditive.id, withAdditive),
      overallScore: 40,
    });

    await stored({ brand: "Pulita", name: "Pulita Dry" }, 80);

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/products/${withAdditive.id}/alternatives`,
    });

    const page = ListAlternativesResponseSchema.parse(response.json());
    expect(page.items[0]?.reasonKey).toBe("fewer_additives");
  });
});

describe("listRankingCategories", () => {
  it("counts the evaluated products of each category and species", async () => {
    await stored({ brand: "Uno", name: "Uno" }, 80);
    await stored({ brand: "Due", name: "Due" }, 70);
    await stored({ brand: "Gatto", name: "Gatto", species: "cat" }, 60);
    // Stored but never judged: it is in no ranking.
    await harness.app.repositories.products.insert(
      aProduct({ brand: "Ignoto", name: "Ignoto" }),
    );

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/rankings",
    });

    expect(response.statusCode).toBe(200);
    const body = ListRankingCategoriesResponseSchema.parse(response.json());

    const dogs = body.categories.find(
      (category) =>
        category.categoryKey === "dry_complete" && category.species === "dog",
    );
    const cats = body.categories.find(
      (category) =>
        category.categoryKey === "dry_complete" && category.species === "cat",
    );

    expect(dogs?.productCount).toBe(2);
    expect(cats?.productCount).toBe(1);
  });
});

describe("getRanking", () => {
  it("orders by the stored score and numbers the ranks from 1", async () => {
    const best = await stored({ brand: "Prima", name: "Prima" }, 95);
    const second = await stored({ brand: "Seconda", name: "Seconda" }, 75);
    const third = await stored({ brand: "Terza", name: "Terza" }, 55);

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/rankings/dry_complete?species=dog",
    });

    expect(response.statusCode).toBe(200);
    const ranking = RankingSchema.parse(response.json());

    expect(ranking.items.map((entry) => entry.product.id)).toStrictEqual([
      best.id,
      second.id,
      third.id,
    ]);
    expect(ranking.items.map((entry) => entry.rank)).toStrictEqual([1, 2, 3]);
    expect(ranking.items.map((entry) => entry.overallScore)).toStrictEqual([
      95, 75, 55,
    ]);
    expect(ranking.category.productCount).toBe(3);
  });

  it("numbers the ranks across the whole ranking, not inside the page", async () => {
    await stored({ brand: "Prima", name: "Prima" }, 95);
    await stored({ brand: "Seconda", name: "Seconda" }, 75);
    await stored({ brand: "Terza", name: "Terza" }, 55);

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/rankings/dry_complete?species=dog&page=2&pageSize=2",
    });

    const ranking = RankingSchema.parse(response.json());
    expect(ranking.items).toHaveLength(1);
    // Line one of page two is rank three, not rank one.
    expect(ranking.items[0]?.rank).toBe(3);
  });

  it("answers ranking_not_found for a category nobody has anything in", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/rankings/supplements?species=dog",
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe("ranking_not_found");
  });

  it("is open: no token, and an answer", async () => {
    await stored({ brand: "Prima", name: "Prima" }, 95);

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/rankings/dry_complete?species=dog",
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).not.toContain("_id");
  });

  it("refuses to answer a ranking that names no animal", async () => {
    await stored({ brand: "Prima", name: "Prima" }, 95);

    // A ranking is the pair (category, species). Half a pair is not a request the
    // server completes with a guess: it is an invalid one. This is the test that
    // keeps `species` required, and the whole defect lived in the guess.
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/rankings/dry_complete",
    });

    expect(response.statusCode).toBe(422);
  });

  it("never mixes two animals, and counts the pair it was asked for", async () => {
    const catFood = {
      species: "cat",
      form: "wet",
      category: "wet_complete",
    } as const;
    await stored({ brand: "Cane A", name: "Cane A" }, 90);
    await stored({ brand: "Cane B", name: "Cane B" }, 80);
    await stored({ brand: "Cane C", name: "Cane C" }, 70);
    const catBest = await stored(
      { brand: "Gatto A", name: "Gatto A", ...catFood },
      95,
    );
    const catSecond = await stored(
      { brand: "Gatto B", name: "Gatto B", ...catFood },
      60,
    );

    // What the list of rankings announces for the cat pair…
    const categories = ListRankingCategoriesResponseSchema.parse(
      (
        await harness.app.inject({ method: "GET", url: "/api/rankings" })
      ).json(),
    );
    const announced = categories.categories.find(
      (entry) =>
        entry.categoryKey === "wet_complete" && entry.species === "cat",
    );
    expect(announced?.productCount).toBe(2);

    // …is exactly what opening that ranking gives.
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/rankings/wet_complete?species=cat",
    });

    expect(response.statusCode).toBe(200);
    const ranking = RankingSchema.parse(response.json());

    expect(ranking.category.species).toBe("cat");
    expect(ranking.category.productCount).toBe(announced?.productCount);
    expect(ranking.items.map((entry) => entry.product.id)).toStrictEqual([
      catBest.id,
      catSecond.id,
    ]);
    // Not one line of the other animal, whatever its score.
    expect(
      ranking.items.every((entry) => entry.product.species === "cat"),
    ).toBe(true);
  });
});

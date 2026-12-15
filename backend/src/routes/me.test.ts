/**
 * Favourites, history and preferences: that they are the caller's and nobody else's,
 * and that the two conflicts the contract names really happen.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  DietaryPreferencesSchema,
  FavoriteSchema,
  HistoryEntrySchema,
  ListFavoritesResponseSchema,
  ListHistoryResponseSchema,
  ProblemSchema,
  type Product,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { aProduct, anEvaluation } from "../test/factories.js";
import { signIn } from "../test/auth.js";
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

/** A product with the evaluation a favourite and a history line both carry. */
async function published(brand = "Buona Crocchetta"): Promise<Product> {
  const product = await harness.app.repositories.products.insert(
    aProduct({ brand }),
  );
  await harness.app.repositories.evaluations.insert(
    anEvaluation(product.id, product),
  );
  return product;
}

describe("favorites", () => {
  it("adds one, lists it, and removes it", async () => {
    const caller = await signIn(harness.app);
    const product = await published();

    const added = await harness.app.inject({
      method: "PUT",
      url: `/api/me/favorites/${product.id}`,
      headers: caller.headers,
    });

    expect(added.statusCode).toBe(201);
    expect(FavoriteSchema.parse(added.json()).product.id).toBe(product.id);

    const listed = await harness.app.inject({
      method: "GET",
      url: "/api/me/favorites",
      headers: caller.headers,
    });
    const page = ListFavoritesResponseSchema.parse(listed.json());
    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.evaluation.criteria).toHaveLength(7);

    const removed = await harness.app.inject({
      method: "DELETE",
      url: `/api/me/favorites/${product.id}`,
      headers: caller.headers,
    });
    expect(removed.statusCode).toBe(204);

    const empty = await harness.app.inject({
      method: "GET",
      url: "/api/me/favorites",
      headers: caller.headers,
    });
    expect(ListFavoritesResponseSchema.parse(empty.json()).items).toStrictEqual(
      [],
    );
  });

  it("answers favorite_already_exists the second time", async () => {
    const caller = await signIn(harness.app);
    const product = await published();

    const url = `/api/me/favorites/${product.id}`;
    expect(
      (
        await harness.app.inject({
          method: "PUT",
          url,
          headers: caller.headers,
        })
      ).statusCode,
    ).toBe(201);

    const again = await harness.app.inject({
      method: "PUT",
      url,
      headers: caller.headers,
    });

    expect(again.statusCode).toBe(409);
    expect(ProblemSchema.parse(again.json()).code).toBe(
      "favorite_already_exists",
    );
  });

  it("keeps one user's favourites out of another's list", async () => {
    const mine = await signIn(harness.app, { email: "sara@example.com" });
    const theirs = await signIn(harness.app, { email: "luca@example.com" });
    const product = await published();

    await harness.app.inject({
      method: "PUT",
      url: `/api/me/favorites/${product.id}`,
      headers: mine.headers,
    });

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/me/favorites",
      headers: theirs.headers,
    });

    const page = ListFavoritesResponseSchema.parse(response.json());
    expect(page.items).toStrictEqual([]);
    expect(page.meta.total).toBe(0);
  });

  it("answers product_not_found for a product nobody stored", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "PUT",
      url: "/api/me/favorites/6710f2b1c8a4e2b9d1f0a3c7",
      headers: caller.headers,
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe("product_not_found");
  });

  it("refuses a caller with no token", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/me/favorites",
    });

    expect(response.statusCode).toBe(401);
  });
});

describe("history", () => {
  it("writes a line and lists it, newest first", async () => {
    const caller = await signIn(harness.app);
    const first = await published("Prima");
    const second = await published("Seconda");

    const one = await harness.app.inject({
      method: "POST",
      url: "/api/me/history",
      headers: caller.headers,
      payload: { productId: first.id, source: "search" },
    });
    expect(one.statusCode).toBe(201);
    expect(HistoryEntrySchema.parse(one.json()).source).toBe("search");

    await harness.app.inject({
      method: "POST",
      url: "/api/me/history",
      headers: caller.headers,
      payload: { productId: second.id, source: "scan" },
    });

    const listed = await harness.app.inject({
      method: "GET",
      url: "/api/me/history",
      headers: caller.headers,
    });

    const page = ListHistoryResponseSchema.parse(listed.json());
    expect(page.items).toHaveLength(2);
    expect(page.items[0]?.product.id).toBe(second.id);
  });

  it("forgets one line", async () => {
    const caller = await signIn(harness.app);
    const product = await published();

    const written = await harness.app.inject({
      method: "POST",
      url: "/api/me/history",
      headers: caller.headers,
      payload: { productId: product.id, source: "link" },
    });
    const entry = HistoryEntrySchema.parse(written.json());

    const removed = await harness.app.inject({
      method: "DELETE",
      url: `/api/me/history/${entry.id}`,
      headers: caller.headers,
    });

    expect(removed.statusCode).toBe(204);
    expect(await harness.app.repositories.history.count()).toBe(0);
  });

  it("answers history_entry_not_found for somebody else's line", async () => {
    const mine = await signIn(harness.app, { email: "sara@example.com" });
    const theirs = await signIn(harness.app, { email: "luca@example.com" });
    const product = await published();

    const written = await harness.app.inject({
      method: "POST",
      url: "/api/me/history",
      headers: mine.headers,
      payload: { productId: product.id, source: "link" },
    });
    const entry = HistoryEntrySchema.parse(written.json());

    const response = await harness.app.inject({
      method: "DELETE",
      url: `/api/me/history/${entry.id}`,
      headers: theirs.headers,
    });

    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe(
      "history_entry_not_found",
    );
    // And it is still there, because it was never theirs to delete.
    expect(await harness.app.repositories.history.count()).toBe(1);
  });
});

describe("dietary preferences", () => {
  it("answers an empty set before the user has said anything", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/me/preferences",
      headers: caller.headers,
    });

    expect(response.statusCode).toBe(200);
    const preferences = DietaryPreferencesSchema.parse(response.json());
    expect(preferences.avoidIngredientCategories).toStrictEqual([]);
    expect(preferences.species).toBeUndefined();
  });

  it("replaces the whole set, clearing what the body leaves out", async () => {
    const caller = await signIn(harness.app);

    await harness.app.inject({
      method: "PUT",
      url: "/api/me/preferences",
      headers: caller.headers,
      payload: {
        species: "dog",
        lifeStage: "adult",
        avoidIngredientCategories: ["refined_grain"],
        avoidAdditiveRiskAbove: "limited",
      },
    });

    const replaced = await harness.app.inject({
      method: "PUT",
      url: "/api/me/preferences",
      headers: caller.headers,
      payload: { avoidIngredientCategories: [] },
    });

    expect(replaced.statusCode).toBe(200);
    const preferences = DietaryPreferencesSchema.parse(replaced.json());
    expect(preferences.species).toBeUndefined();
    expect(preferences.lifeStage).toBeUndefined();
    expect(preferences.avoidAdditiveRiskAbove).toBeUndefined();
    expect(preferences.avoidIngredientCategories).toStrictEqual([]);

    // And it is one row per user, not a pile of them.
    expect(await harness.app.repositories.preferences.count()).toBe(1);
  });

  it("keeps one user's preferences out of another's", async () => {
    const mine = await signIn(harness.app, { email: "sara@example.com" });
    const theirs = await signIn(harness.app, { email: "luca@example.com" });

    await harness.app.inject({
      method: "PUT",
      url: "/api/me/preferences",
      headers: mine.headers,
      payload: { species: "cat", avoidIngredientCategories: ["sweetener"] },
    });

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/me/preferences",
      headers: theirs.headers,
    });

    const preferences = DietaryPreferencesSchema.parse(response.json());
    expect(preferences.species).toBeUndefined();
    expect(preferences.avoidIngredientCategories).toStrictEqual([]);
  });
});

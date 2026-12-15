import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  AdditiveSchema,
  EvaluationSchema,
  ProductSchema,
  scoreRecipe,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import {
  createRepositories,
  type Repositories,
} from "../repositories/index.js";
import { startTestMongo, type TestMongo } from "../test/mongo.js";
import { SEED_PRODUCTS, seed } from "./seed.js";

let mongo: TestMongo;
let repositories: Repositories;

beforeAll(async () => {
  mongo = await startTestMongo();
  repositories = createRepositories(mongo.db);
}, 120_000);

afterAll(async () => {
  await mongo.stop();
});

beforeEach(async () => {
  await mongo.clear();
  await ensureIndexes(mongo.db);
});

describe("seed", () => {
  it("writes a catalogue that passes the contracts", async () => {
    const summary = await seed(repositories);

    expect(summary.products).toBe(SEED_PRODUCTS.length);
    expect(summary.products).toBeGreaterThanOrEqual(10);

    const page = await repositories.products.list({ page: 1, pageSize: 50 });
    expect(page.items).toHaveLength(SEED_PRODUCTS.length);
    for (const product of page.items) {
      expect(() => ProductSchema.parse(product)).not.toThrow();
    }
  });

  it("covers dry and wet, dog and cat", async () => {
    await seed(repositories);
    const page = await repositories.products.list({ page: 1, pageSize: 50 });

    const species = new Set(page.items.map((item) => item.species));
    const forms = new Set(page.items.map((item) => item.form));

    expect([...species].sort()).toStrictEqual(["cat", "dog"]);
    expect(forms.has("dry")).toBe(true);
    expect(forms.has("wet")).toBe(true);
  });

  it("stores evaluations the engine computed, not scores written by hand", async () => {
    await seed(repositories);
    const page = await repositories.products.list({ page: 1, pageSize: 50 });

    for (const product of page.items) {
      const evaluation = await repositories.evaluations.currentForProduct(
        product.id,
      );
      expect(evaluation).not.toBeNull();
      if (evaluation === null) {
        continue;
      }

      expect(() => EvaluationSchema.parse(evaluation)).not.toThrow();

      const recomputed = scoreRecipe({
        species: product.species,
        form: product.form,
        lifeStage: product.lifeStage,
        recipe: product.recipe,
        analyticalConstituents: product.analyticalConstituents,
      });

      expect(evaluation.overallScore).toBe(recomputed.overallScore);
      expect(evaluation.grade).toBe(recomputed.grade);
      expect(evaluation.criteria).toHaveLength(7);
      expect(evaluation.scoringVersion).toBe(recomputed.scoringVersion);
    }
  });

  it("tells a good label from a poor one, which is the point of the sample", async () => {
    await seed(repositories);
    const page = await repositories.products.list({ page: 1, pageSize: 50 });

    const scores = new Map<string, number>();
    for (const product of page.items) {
      const evaluation = await repositories.evaluations.currentForProduct(
        product.id,
      );
      if (evaluation !== null) {
        scores.set(`${product.brand} ${product.name}`, evaluation.overallScore);
      }
    }

    const best = Math.max(...scores.values());
    const worst = Math.min(...scores.values());
    expect(best).toBeGreaterThan(worst);

    const poor = scores.get("Primo Morso Crocchette Classiche Cane") ?? 100;
    const good = scores.get("Buona Crocchetta Adult Chicken & Rice") ?? 0;
    expect(poor).toBeLessThan(good);
  });

  it("writes the additives the recipes name, each with its own card", async () => {
    const summary = await seed(repositories);

    expect(summary.additives).toBeGreaterThan(0);
    await expect(repositories.additives.count()).resolves.toBe(
      summary.additives,
    );

    const card = await repositories.additives.byCode("bha");
    expect(card).not.toBeNull();
    if (card !== null) {
      expect(() => AdditiveSchema.parse(card)).not.toThrow();
      expect(card.risk).toBe("high");
      expect(card.descriptionKey).toBe("additive.bha");
    }
  });

  it("is idempotent: running it twice leaves what running it once left", async () => {
    const first = await seed(repositories);
    const second = await seed(repositories);

    expect(second).toStrictEqual(first);
    await expect(repositories.products.count()).resolves.toBe(first.products);
    await expect(repositories.evaluations.count()).resolves.toBe(
      first.evaluations,
    );
    await expect(repositories.additives.count()).resolves.toBe(first.additives);
  });
});

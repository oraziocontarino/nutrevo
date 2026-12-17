/**
 * The lookup path with no AI at all: `NUTREVO_AI_PROVIDER=none`.
 *
 * This is what a real person meets while no licence has been bought, and the one
 * thing it must never do is invent. The three tests below are the promise:
 *
 *  - a barcode nobody has catalogued ends `not_found`, and nothing was written;
 *  - the catalogue still answers first, with its real evaluation;
 *  - an evaluation born without an AI is the engine's — same score, same criteria —
 *    and says so with `rationaleSource: "engine"` instead of crediting an AI that
 *    never wrote a word.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LookupResultSchema, scoreRecipe } from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { createNoneAiProvider } from "../services/ai/noneAiProvider.js";
import { aProduct, anEvaluation } from "../test/factories.js";
import { signIn } from "../test/auth.js";
import { startTestApp, type TestApp } from "../test/app.js";

/** A barcode of a real box that this project has never heard of. */
const UNKNOWN_BARCODE = "4056489123453";

let harness: TestApp;

beforeAll(async () => {
  harness = await startTestApp({ ai: createNoneAiProvider() });
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
});

describe("createLookup without an AI provider", () => {
  it("answers not_found for an unknown barcode, and invents nothing", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { barcode: UNKNOWN_BARCODE },
    });

    expect(response.statusCode).toBe(201);
    expect(LookupResultSchema.parse(response.json()).status).toBe("not_found");

    // The part that matters: no candidate was proposed and no product was born.
    expect(await harness.app.repositories.products.count()).toBe(0);
    expect(await harness.app.repositories.evaluations.count()).toBe(0);
  });

  it("still serves a catalogued product with its own evaluation", async () => {
    const caller = await signIn(harness.app);
    const product = await harness.app.repositories.products.insert(
      aProduct({ barcode: "8012345678907" }),
    );
    const stored = await harness.app.repositories.evaluations.insert(
      anEvaluation(product.id, product),
    );

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { barcode: "8012345678907" },
    });

    expect(response.statusCode).toBe(201);
    const result = LookupResultSchema.parse(response.json());
    expect(result.status).toBe("resolved");
    if (result.status === "resolved") {
      expect(result.product.id).toBe(product.id);
      expect(result.evaluation.id).toBe(stored.id);
      expect(result.evaluation.overallScore).toBe(stored.overallScore);
    }
  });

  it("credits the engine, not an AI, for an evaluation nobody wrote", async () => {
    const caller = await signIn(harness.app);
    // A product in the catalogue that has never been judged: the one place where
    // `writeRationale` is reachable without the AI having searched anything.
    const product = await harness.app.repositories.products.insert(
      aProduct({ barcode: "8012345678907" }),
    );

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { barcode: "8012345678907" },
    });

    expect(response.statusCode).toBe(201);
    const result = LookupResultSchema.parse(response.json());
    expect(result.status).toBe("resolved");
    if (result.status !== "resolved") {
      return;
    }

    const { evaluation } = result;
    expect(evaluation.rationaleSource).toBe("engine");
    expect(evaluation.rationale.length).toBeGreaterThan(0);

    // The AI never decided the grade, so taking it away changes nothing about it:
    // the engine run here and the engine run in the test both say the same number.
    const expected = scoreRecipe({
      species: product.species,
      form: product.form,
      lifeStage: product.lifeStage,
      recipe: product.recipe,
      analyticalConstituents: product.analyticalConstituents,
    });

    expect(evaluation.overallScore).toBe(expected.overallScore);
    expect(evaluation.grade).toBe(expected.grade);
    expect(evaluation.band).toBe(expected.band);
    expect(evaluation.scoringVersion).toBe(expected.scoringVersion);
    expect(evaluation.criteria.map((criterion) => criterion.score)).toEqual(
      expected.criteria.map((criterion) => criterion.score),
    );
  });
});

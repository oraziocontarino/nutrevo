/**
 * One AI candidate with a high confidence is still not an answer.
 *
 * The confidence is the proposer's own opinion of its proposal, and the proposer is a
 * model. The rule that decides «is this what was typed» is the one of the catalogue
 * (`catalogueSearch.ts`): the text must name brand and name in full. When it does not,
 * the person is asked — and nothing is read, registered or judged before they answer.
 */
import { describe, expect, it } from "vitest";
import { LookupResultSchema, type LookupResult } from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import type { AiProvider } from "../services/ai/index.js";
import { createFakeAiProvider } from "../services/ai/fakeAiProvider.js";
import { engineRationale } from "../services/ai/noneAiProvider.js";
import { signIn } from "../test/auth.js";
import { startTestApp } from "../test/app.js";

const CANDIDATE = {
  candidateId: "c1",
  brand: "Buona Crocchetta",
  name: "Adult Chicken & Rice",
  sourceUrl: "https://example.com/p",
  confidence: 0.97,
  matchReason: "Stesso nome",
} as const;

async function scan(query: string): Promise<{
  result: LookupResult;
  extracted: number;
  products: number;
}> {
  let extracted = 0;
  const fake = createFakeAiProvider();
  const ai: AiProvider = {
    name: "gate",
    model: "none",
    rationaleSource: "engine",
    searchProduct: async () => [CANDIDATE],
    extractRecipe: async (candidate) => {
      extracted += 1;
      return fake.extractRecipe(candidate);
    },
    async writeRationale(product, scoreResult) {
      return engineRationale(product, scoreResult);
    },
  };
  const harness = await startTestApp({ ai });
  try {
    await ensureIndexes(harness.mongo.db);
    const caller = await signIn(harness.app);
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { query },
    });
    return {
      result: LookupResultSchema.parse(response.json()),
      extracted,
      products: await harness.app.repositories.products.count(),
    };
  } finally {
    await harness.stop();
  }
}

describe("a single, confident AI candidate", () => {
  it("is a proposal when the name typed is not the name proposed", async () => {
    const { result, extracted, products } = await scan("Buona Crocchetta");

    expect(result.status).toBe("candidates");
    expect(extracted).toBe(0);
    expect(products).toBe(0);
  }, 120_000);

  it("is a proposal when it is another product altogether", async () => {
    const { result, extracted, products } = await scan("Casa Felina Tonno");

    expect(result.status).toBe("candidates");
    expect(extracted).toBe(0);
    expect(products).toBe(0);
  }, 120_000);

  it("resolves when the text names brand and name in full", async () => {
    const { result } = await scan("buona crocchetta ADULT chicken & rice");

    expect(result.status).toBe("resolved");
  }, 120_000);
});

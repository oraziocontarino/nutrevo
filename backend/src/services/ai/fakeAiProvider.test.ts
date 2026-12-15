/**
 * The fake provider, on its own: that it is deterministic, that it reaches all four
 * outcomes, and that it cannot hand out anything its own schema would refuse.
 */
import { describe, expect, it } from "vitest";
import { ProductCandidateSchema } from "@nutrevo/contracts";
import { isAppError } from "../../plugins/errorHandler.js";
import {
  createFakeAiProvider,
  FAKE_INVALID_ANSWER_QUERY,
  FAKE_NOT_FOUND_QUERY,
  FAKE_UNAVAILABLE_QUERY,
} from "./fakeAiProvider.js";
import { aStoredProduct } from "../../test/factories.js";
import { scoreProduct } from "../../domain/evaluationBuilder.js";

const provider = createFakeAiProvider();

describe("searchProduct", () => {
  it("answers the same thing to the same question, twice", async () => {
    const query = { query: "qualcosa di simile al salmone" };

    expect(await provider.searchProduct(query)).toStrictEqual(
      await provider.searchProduct(query),
    );
  });

  it("finds one confident candidate for an exact name", async () => {
    const found = await provider.searchProduct({
      query: "Buona Crocchetta adult chicken",
    });

    expect(found).toHaveLength(1);
    expect(found[0]?.confidence).toBeGreaterThanOrEqual(0.8);
  });

  it("finds one confident candidate for a barcode it knows", async () => {
    const found = await provider.searchProduct({ barcode: "8012345678903" });

    expect(found).toHaveLength(1);
    expect(found[0]?.brand).toBe("Buona Crocchetta");
  });

  it("proposes at most three, closest first, each of them a ProductCandidate", async () => {
    const found = await provider.searchProduct({ query: "crocchette varie" });

    expect(found.length).toBeGreaterThan(1);
    expect(found.length).toBeLessThanOrEqual(3);

    const confidences = found.map((candidate) => candidate.confidence);
    expect([...confidences].sort((a, b) => b - a)).toStrictEqual(confidences);

    for (const candidate of found) {
      expect(() => ProductCandidateSchema.parse(candidate)).not.toThrow();
    }
    // The identifiers are ours, and they are unique inside the lookup.
    expect(new Set(found.map((candidate) => candidate.candidateId)).size).toBe(
      found.length,
    );
  });

  it("finds nothing when it is asked for nothing findable", async () => {
    expect(
      await provider.searchProduct({ query: FAKE_NOT_FOUND_QUERY }),
    ).toStrictEqual([]);
  });

  it("fails as ai_unavailable when it cannot answer", async () => {
    await expect(
      provider.searchProduct({ query: FAKE_UNAVAILABLE_QUERY }),
    ).rejects.toSatisfy(
      (error: unknown) => isAppError(error) && error.code === "ai_unavailable",
    );
  });
});

describe("extractRecipe", () => {
  it("extracts a recipe that passes the contract", async () => {
    const [candidate] = await provider.searchProduct({
      query: "Buona Crocchetta adult chicken",
    });
    if (candidate === undefined) {
      throw new Error("the fake found nothing to extract");
    }

    const extraction = await provider.extractRecipe(candidate);
    expect(extraction.recipe.ingredients.length).toBeGreaterThan(0);
    expect(extraction.recipe.ingredients[0]?.position).toBe(1);
    expect(extraction.analyticalConstituents.basis).toBe("per_100g");
  });

  it("throws away an answer that does not pass its schema", async () => {
    const [candidate] = await provider.searchProduct({
      query: FAKE_INVALID_ANSWER_QUERY,
    });
    if (candidate === undefined) {
      throw new Error("the fake found nothing at all");
    }

    await expect(provider.extractRecipe(candidate)).rejects.toSatisfy(
      (error: unknown) =>
        isAppError(error) && error.code === "ai_invalid_response",
    );
  });

  it("says nothing about what came back in the error it raises", async () => {
    const [candidate] = await provider.searchProduct({
      query: FAKE_INVALID_ANSWER_QUERY,
    });
    if (candidate === undefined) {
      throw new Error("the fake found nothing at all");
    }

    try {
      await provider.extractRecipe(candidate);
      expect.unreachable("the malformed extraction was accepted");
    } catch (error) {
      expect(isAppError(error)).toBe(true);
      if (isAppError(error)) {
        // The detail names the operation and nothing a third party wrote.
        expect(error.detail).toBe(
          "The AI answer to extractRecipe does not pass its schema",
        );
      }
    }
  });
});

describe("writeRationale", () => {
  it("writes a sentence, and the same one twice", async () => {
    const product = aStoredProduct();
    const scored = scoreProduct(product);

    const first = await provider.writeRationale(product, scored);
    const second = await provider.writeRationale(product, scored);

    expect(first).toBe(second);
    expect(first.length).toBeGreaterThan(0);
    // It explains the score it was given; it does not produce one.
    expect(first).toContain(String(scored.overallScore));
  });
});

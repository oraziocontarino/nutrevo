/**
 * A search by text never settles on a product by itself.
 *
 * The defect this file guards: somebody typed a brand and forgot the product, the
 * catalogue answered with the first product of that brand, and it was served as the
 * one found — with a grade next to it. The only text search allowed to resolve is
 * the one with a single result whose brand and name are both named in full; every
 * other is a question, and a question writes nothing.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LookupResultSchema, type LookupResult } from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import type { AiProvider } from "../services/ai/index.js";
import { signIn } from "../test/auth.js";
import { aProduct, anEvaluation } from "../test/factories.js";
import { startTestApp, type TestApp } from "../test/app.js";

let harness: TestApp;
let touched = 0;

/** The catalogue answers everything here: the AI must never be asked. */
const forbidden: AiProvider = {
  name: "forbidden",
  model: "none",
  rationaleSource: "ai",
  searchProduct: () => {
    touched += 1;
    throw new Error("the AI must not be called");
  },
  extractRecipe: () => {
    touched += 1;
    throw new Error("the AI must not be called");
  },
  writeRationale: () => {
    touched += 1;
    throw new Error("the AI must not be called");
  },
};

beforeAll(async () => {
  harness = await startTestApp({ ai: forbidden });
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  touched = 0;
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
});

async function stock(brand: string, name: string): Promise<string> {
  const product = await harness.app.repositories.products.insert(
    aProduct({ brand, name }),
  );
  await harness.app.repositories.evaluations.insert(
    anEvaluation(product.id, product),
  );
  return product.id;
}

async function ask(query: string): Promise<{
  result: LookupResult;
  headers: { authorization: string };
}> {
  const caller = await signIn(harness.app);
  const response = await harness.app.inject({
    method: "POST",
    url: "/api/lookups",
    headers: caller.headers,
    payload: { query },
  });
  expect(response.statusCode).toBe(201);
  return {
    result: LookupResultSchema.parse(response.json()),
    headers: caller.headers,
  };
}

/** Every collection a wrong answer could leave a trace in. */
async function traces(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const name of [
    "nv_products",
    "nv_evaluations",
    "nv_history",
    "nv_favorites",
    "nv_lookup_misses",
    "nv_ai_calls",
    "nv_search_calls",
  ]) {
    counts[name] = await harness.mongo.db.collection(name).countDocuments();
  }
  return counts;
}

describe("a search by text", () => {
  it("asks, and writes nothing, when only the brand is typed and one product matches", async () => {
    await stock("Acme", "Manzo Adult");
    const before = await traces();

    const { result } = await ask("Acme");

    expect(result.status).toBe("candidates");
    if (result.status === "candidates") {
      expect(result.candidates).toHaveLength(1);
    }
    expect(await traces()).toStrictEqual(before);
    expect(touched).toBe(0);
  });

  it("asks, and writes nothing, when several products match", async () => {
    await stock("Acme", "Manzo Adult");
    await stock("Acme", "Pollo Adult");
    await stock("Acme", "Salmone Adult");
    const before = await traces();

    const { result } = await ask("Acme");

    expect(result.status).toBe("candidates");
    if (result.status === "candidates") {
      expect(result.candidates).toHaveLength(3);
    }
    expect(await traces()).toStrictEqual(before);
  });

  it("asks even when one product matches and brand and name are both typed", async () => {
    // The rule this reverses, and why. Naming a product in full used to be
    // treated as naming *that* product, and it is not: there is one catalogue
    // behind a search and several hundred thousand tins in the world, so «the
    // only one we have that is called this» is a fact about us, not about the
    // tin in somebody's hand. Only a barcode identifies a tin. Everything else
    // — a name typed, a photograph, a reading off the front — is a proposal, and
    // a proposal is shown and confirmed.
    const id = await stock("Acme", "Manzo Adult");
    await stock("Altra", "Pollo Senior");

    const { result } = await ask("acme  MANZO adult");

    expect(result.status).toBe("candidates");
    if (result.status === "candidates") {
      expect(result.candidates).toHaveLength(1);
      // Exactly the product it used to serve unasked — now offered, not served.
      expect(result.candidates[0]?.candidateId).toBe(`catalogue:${id}`);
    }
  });

  it("asks when the full name also matches a sibling", async () => {
    await stock("Acme", "Manzo");
    await stock("Acme", "Manzo Light");

    const { result } = await ask("Acme Manzo");

    expect(result.status).toBe("candidates");
  });

  it("proposes the three best matches out of many, not the first three", async () => {
    await stock("Acme", "Pollo");
    await stock("Acme", "Tacchino");
    await stock("Acme", "Agnello");
    await stock("Acme", "Anatra");
    const salmon = await stock("Acme", "Salmone Adult");
    await stock("Altra", "Salmone");

    const { result } = await ask("Acme Salmone Adult");

    expect(result.status).toBe("candidates");
    if (result.status === "candidates") {
      expect(result.candidates).toHaveLength(3);
      expect(result.candidates[0]?.name).toBe("Salmone Adult");
      const sorted = result.candidates.map((entry) => entry.confidence);
      expect([...sorted].sort((a, b) => b - a)).toStrictEqual(sorted);
    }
    expect(salmon).toBeTruthy();
  });
});

describe("choosing among catalogue candidates", () => {
  it("leads to the product sheet, without the AI", async () => {
    const id = await stock("Acme", "Manzo Adult");
    await stock("Acme", "Pollo Adult");
    const { result, headers } = await ask("Acme");
    if (result.status !== "candidates") {
      throw new Error("expected candidates");
    }
    const chosen = result.candidates.find(
      (entry) => entry.name === "Manzo Adult",
    );

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/lookups/${result.lookupId}/select`,
      headers,
      payload: {
        choice: { kind: "candidate", candidateId: chosen?.candidateId },
      },
    });

    expect(response.statusCode).toBe(200);
    const settled = LookupResultSchema.parse(response.json());
    expect(settled.status).toBe("resolved");
    if (settled.status === "resolved") {
      expect(settled.product.id).toBe(id);
    }
    expect(touched).toBe(0);
  });

  it("registers nothing when the answer is «none of these»", async () => {
    await stock("Acme", "Manzo Adult");
    await stock("Acme", "Pollo Adult");
    const { result, headers } = await ask("Acme");
    if (result.status !== "candidates") {
      throw new Error("expected candidates");
    }
    const before = await traces();

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/lookups/${result.lookupId}/select`,
      headers,
      payload: { choice: { kind: "none" } },
    });

    expect(LookupResultSchema.parse(response.json()).status).toBe("not_found");
    expect(await traces()).toStrictEqual(before);
  });
});

/**
 * A scan ends in one of three ways, and in no fourth.
 *
 *   found                      → the product sheet
 *   found, but not pet food    → `not_found` / `not_pet_food`  («non ci sembra un alimento…»)
 *   not found at all           → `not_found` / `no_match`      («non l'abbiamo trovato»)
 *
 * What the person reads for each is decided by `@nutrevo/i18n` from the `reason`, so
 * the thing to prove here is the **reason** — and that no path of the search, a broken
 * AI answer included, escapes into `failed`, whose words say that something broke when
 * what happened is «we did not find it».
 */
import { describe, expect, it } from "vitest";
import { LookupResultSchema, type LookupResult } from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { AppError } from "../plugins/errorHandler.js";
import { createLookupService } from "../services/lookupService.js";
import type { AiProvider } from "../services/ai/index.js";
import { createFakeAiProvider } from "../services/ai/fakeAiProvider.js";
import { engineRationale } from "../services/ai/noneAiProvider.js";
import { signIn } from "../test/auth.js";
import { startTestApp, type TestApp } from "../test/app.js";

/** A provider whose search and extraction are whatever the test says. */
function aiWith(
  behaviour: Pick<AiProvider, "searchProduct" | "extractRecipe">,
): AiProvider {
  return {
    name: "outcomes",
    model: "none",
    rationaleSource: "engine",
    ...behaviour,
    async writeRationale(product, scoreResult) {
      return engineRationale(product, scoreResult);
    },
  };
}

/** What a signed in caller reads after asking for this product. */
async function scan(
  ai: AiProvider,
  payload: { readonly query: string } | { readonly barcode: string },
): Promise<{
  status: number;
  result: LookupResult | { status: "problem"; code: string };
}> {
  const harness: TestApp = await startTestApp({ ai });
  try {
    await ensureIndexes(harness.mongo.db);
    const caller = await signIn(harness.app);
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload,
    });

    if (response.statusCode >= 400) {
      return {
        status: response.statusCode,
        result: { status: "problem", code: String(response.json().code) },
      };
    }

    return {
      status: response.statusCode,
      result: LookupResultSchema.parse(response.json()),
    };
  } finally {
    await harness.stop();
  }
}

const NOT_ASKED = async (): Promise<never> => {
  throw new Error("not asked in this test");
};

const CANDIDATE = {
  candidateId: "c1",
  brand: "Marca",
  name: "Prodotto",
  sourceUrl: "https://example.com/p",
  confidence: 0.95,
  matchReason: "Stesso nome",
} as const;

describe("not found at all: «non l'abbiamo trovato»", () => {
  it("is not_found / no_match when nothing is found anywhere", async () => {
    const { status, result } = await scan(
      aiWith({ searchProduct: async () => [], extractRecipe: NOT_ASKED }),
      { query: "Marca Prodotto" },
    );

    expect(status).toBe(201);
    expect(result).toMatchObject({ status: "not_found", reason: "no_match" });
  }, 120_000);

  it("is not_found / no_match when the AI search answers something we cannot read", async () => {
    const { status, result } = await scan(
      aiWith({
        searchProduct: async () => {
          throw new AppError("ai_invalid_response");
        },
        extractRecipe: NOT_ASKED,
      }),
      { query: "Marca Prodotto" },
    );

    // Today this is a 502, and a `failed` that reads «La risposta della ricerca non
    // è utilizzabile»: a breakage nobody can act on, for a product we did not find.
    expect(status).toBe(201);
    expect(result).toMatchObject({ status: "not_found", reason: "no_match" });
  }, 120_000);

  it("is not_found / no_match when the AI service is down", async () => {
    const { status, result } = await scan(
      aiWith({
        searchProduct: async () => {
          throw new AppError("ai_unavailable");
        },
        extractRecipe: NOT_ASKED,
      }),
      { query: "Marca Prodotto" },
    );

    expect(status).toBe(201);
    expect(result).toMatchObject({ status: "not_found", reason: "no_match" });
  }, 120_000);

  it("is not_found / no_match when the one candidate cannot be read", async () => {
    const { status, result } = await scan(
      aiWith({
        searchProduct: async () => [CANDIDATE],
        extractRecipe: async () => {
          throw new AppError("ai_invalid_response");
        },
      }),
      // By code, and it has to be: only a barcode identifies a product, so only
      // a barcode gets as far as an extraction. A name is a proposal and stops
      // at `candidates` (`services/catalogueSearch.ts`).
      { barcode: "4056489123453" },
    );

    expect(status).toBe(201);
    expect(result).toMatchObject({ status: "not_found", reason: "no_match" });
  }, 120_000);
});

/** A well formed extraction of real pet food, borrowed from the fake catalogue. */
async function realPetFood() {
  return createFakeAiProvider().extractRecipe({
    ...CANDIDATE,
    brand: "Buona Crocchetta",
    name: "Adult Chicken & Rice",
  });
}

describe("found, but not pet food: «non ci sembra un alimento per cani o gatti»", () => {
  it("is not_found / not_pet_food when what was read is not food for a dog or a cat", async () => {
    const real = await realPetFood();
    const { status, result } = await scan(
      aiWith({
        searchProduct: async () => [CANDIDATE],
        extractRecipe: async () => ({
          ...real,
          brand: "Marca",
          name: "Lampadina LED E27",
          // No family recognised and no value declared: nothing of a feed.
          recipe: {
            ingredients: [
              {
                name: "Policarbonato",
                position: 1,
                category: "unknown",
                isNamedSource: false,
              },
              {
                name: "Alluminio",
                position: 2,
                category: "unknown",
                isNamedSource: false,
              },
            ],
            declaredPercentageCoverage: 0,
          },
          analyticalConstituents: { basis: "per_100g" },
        }),
      }),
      // By code, and it has to be: only a barcode identifies a product, so only
      // a barcode gets as far as an extraction. A name is a proposal and stops
      // at `candidates` (`services/catalogueSearch.ts`).
      { barcode: "4056489123453" },
    );

    expect(status).toBe(201);
    expect(result).toMatchObject({
      status: "not_found",
      reason: "not_pet_food",
    });
  }, 120_000);
});

describe("found: the sheet", () => {
  it("is resolved when the candidate is real pet food", async () => {
    const real = await realPetFood();
    const { status, result } = await scan(
      aiWith({
        searchProduct: async () => [CANDIDATE],
        extractRecipe: async () => real,
      }),
      // By code, and it has to be: only a barcode identifies a product, so only
      // a barcode gets as far as an extraction. A name is a proposal and stops
      // at `candidates` (`services/catalogueSearch.ts`).
      { barcode: "4056489123453" },
    );

    expect(status).toBe(201);
    expect(result.status).toBe("resolved");
  }, 120_000);
});

describe("the log of a scan", () => {
  it("says, for a not_found, that the catalogue missed and how the search ended", async () => {
    const harness: TestApp = await startTestApp({
      ai: aiWith({
        searchProduct: async () => {
          throw new AppError("ai_invalid_response");
        },
        extractRecipe: NOT_ASKED,
      }),
    });

    try {
      await ensureIndexes(harness.mongo.db);
      const caller = await signIn(harness.app);
      const lines: string[] = [];
      const service = createLookupService({
        repositories: harness.app.repositories,
        ai: harness.app.ai,
        discovery: harness.app.productDiscovery,
        taskRunner: harness.app.taskRunner,
        lookups: harness.config.lookups,
        log: (message, detail) => {
          lines.push(`${message} ${JSON.stringify(detail ?? {})}`);
        },
      });

      const result = await service.createLookup(caller.user, {
        barcode: "4056489123453",
      });
      expect(result.status).toBe("not_found");

      const text = lines.join("\n");
      expect(text).toContain("step 2: the catalogue did not know it");
      expect(text).toContain("the AI search failed");
      expect(text).toContain("ai_invalid_response");
      expect(text).toContain("lookup settled: not_found");
      expect(text).toContain("no_match");
    } finally {
      await harness.stop();
    }
  }, 120_000);
});

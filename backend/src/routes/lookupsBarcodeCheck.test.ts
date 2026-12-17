/**
 * The two things the chain does before it spends: it checks the barcode, and it knows
 * when a search cannot work.
 *
 *  - A code whose last digit does not match the others cannot exist. It is not searched,
 *    not paid for and **not remembered as a hole**, because it is no hole: the reading
 *    went wrong. Proved with providers that fail the test if they are touched.
 *  - A valid code nobody knows, with no name to search for, is not searched either: a
 *    semantic search engine given thirteen bare digits answers a CD of Nick Cave. The
 *    outcome is `name_needed`, and the search that follows — by name — is the road that
 *    works, and files the product **under the barcode that was scanned**.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LookupResultSchema, type LookupResult } from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import type { AiProvider } from "../services/ai/index.js";
import { createMemoryCacheStore } from "../services/cache/index.js";
import { signIn } from "../test/auth.js";
import { startTestApp, testConfig, type TestApp } from "../test/app.js";
import { engineRationale } from "../services/ai/noneAiProvider.js";

/** A real EAN-13 nobody in the chain knows. */
const UNKNOWN_BARCODE = "8056039257887";

/** An EAN-13 made up for a trial: its last digit is wrong. */
const WRONG_DIGIT_BARCODE = "8014030007205";

const PET_FOOD_PAGE = `<html><body><h2>Composizione</h2>
  <p>Carne fresca di pollo (32%), riso integrale, grasso di pollo.</p>
  <h2>Componenti analitici</h2><p>Proteina grezza 32%, grassi 18%.</p></body></html>`;

const DDG_RESULTS = `<a rel="nofollow" class="result__a" href="https://www.example-feed.it/crocchette">Crocchette — composizione</a>`;

/** What the model answers. It names a barcode of its own, which must not win. */
const MODEL_ANSWER = {
  choices: [
    {
      message: {
        content: JSON.stringify({
          productKind: "pet_food",
          brand: "Marca",
          name: "Crocchette Pollo",
          species: "dog",
          form: "dry",
          lifeStage: "adult",
          category: "dry_complete",
          barcode: "4056489123453",
          ingredients: [
            { name: "Carne fresca di pollo", percentage: 32 },
            { name: "Riso integrale", percentage: null },
            { name: "Grasso di pollo", percentage: null },
          ],
          protein: 32,
          fat: 18,
          fibre: null,
          ash: null,
          moisture: null,
          energyKcalPer100g: null,
        }),
      },
    },
  ],
};

interface Recorder {
  readonly urls: string[];
  readonly fetchImpl: typeof fetch;
}

/** A `fetch` that answers from a table and throws on anything the table does not name. */
function recordingFetch(
  routes: Readonly<Record<string, () => Response>>,
): Recorder {
  const urls: string[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    urls.push(url);
    for (const [fragment, answer] of Object.entries(routes)) {
      if (url.includes(fragment)) {
        return answer();
      }
    }
    throw new Error(`the chain reached an address no test configured: ${url}`);
  };
  return { urls, fetchImpl };
}

function callsTo(recorder: Recorder, fragment: string): number {
  return recorder.urls.filter((url) => url.includes(fragment)).length;
}

/** A provider that fails the test if it is touched at all, the rationale included. */
function aiThatMustNotBeTouched(): AiProvider {
  const fail = (): never => {
    throw new Error("the AI was touched for a code that cannot exist");
  };
  return {
    name: "untouchable",
    model: "none",
    rationaleSource: "engine",
    searchProduct: async () => fail(),
    extractRecipe: async () => fail(),
    writeRationale: async () => fail(),
  };
}

/** A provider that finds nothing, and states the engine's own sentence. */
function aiThatFindsNothing(): AiProvider {
  return {
    name: "finds-nothing",
    model: "none",
    rationaleSource: "engine",
    searchProduct: async () => [],
    extractRecipe: async () => {
      throw new Error("nothing was found, so there is nothing to extract");
    },
    writeRationale: async (product, scoreResult) =>
      engineRationale(product, scoreResult),
  };
}

function fullChainConfig() {
  return testConfig({
    NUTREVO_AI_PROVIDER: "http",
    NUTREVO_AI_BASE_URL: "https://api.example.invalid/v1",
    NUTREVO_AI_MODEL: "test-model",
    NUTREVO_AI_API_KEY: "not-a-real-key",
    NUTREVO_SEARCH_PROVIDER: "duckduckgo",
    NUTREVO_BARCODE_DIRECTORY: "upcitemdb",
  });
}

async function lookUp(
  harness: TestApp,
  payload: { barcode?: string; query?: string },
): Promise<LookupResult> {
  const caller = await signIn(harness.app);
  const response = await harness.app.inject({
    method: "POST",
    url: "/api/lookups",
    headers: caller.headers,
    payload,
  });
  expect(response.statusCode).toBe(201);
  return LookupResultSchema.parse(response.json());
}

describe("a barcode whose check digit is wrong", () => {
  let harness: TestApp;
  let recorder: Recorder;

  beforeAll(async () => {
    recorder = recordingFetch({});
    harness = await startTestApp({
      config: fullChainConfig(),
      ai: aiThatMustNotBeTouched(),
      fetchImpl: recorder.fetchImpl,
      cache: createMemoryCacheStore(),
    });
  }, 120_000);

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    await harness.mongo.clear();
    await ensureIndexes(harness.mongo.db);
    recorder.urls.length = 0;
  });

  it("is answered invalid_barcode without a search, a model call or a remembered hole", async () => {
    const result = await lookUp(harness, { barcode: WRONG_DIGIT_BARCODE });

    expect(result).toMatchObject({
      status: "not_found",
      reason: "invalid_barcode",
    });
    // No Open Pet Food Facts, no directory, no Exa, no model: not a single request.
    expect(recorder.urls).toEqual([]);
    expect(await harness.app.repositories.lookupMisses.count()).toBe(0);
    expect(await harness.app.repositories.products.count()).toBe(0);
  });

  it("is refused even when a name comes with it", async () => {
    const result = await lookUp(harness, {
      barcode: WRONG_DIGIT_BARCODE,
      query: "Marca Crocchette Pollo",
    });

    expect(result).toMatchObject({ reason: "invalid_barcode" });
    expect(recorder.urls).toEqual([]);
  });
});

describe("a code outside the GTIN family", () => {
  it("is not refused: the check digit proves nothing about it", async () => {
    const recorder = recordingFetch({
      openpetfoodfacts: () =>
        new Response(JSON.stringify({ status: "failure" }), { status: 404 }),
    });
    const harness = await startTestApp({
      ai: aiThatFindsNothing(),
      fetchImpl: recorder.fetchImpl,
      cache: createMemoryCacheStore(),
    });

    try {
      await ensureIndexes(harness.mongo.db);
      // Eleven digits: neither EAN-8, UPC-A, EAN-13 nor GTIN-14.
      const result = await lookUp(harness, { barcode: "12345678901" });
      expect(result.status).toBe("not_found");
      if (result.status === "not_found") {
        expect(result.reason).not.toBe("invalid_barcode");
      }
      expect(callsTo(recorder, "openpetfoodfacts")).toBe(1);
    } finally {
      await harness.stop();
    }
  }, 120_000);
});

describe("a valid code nobody knows, and no name", () => {
  let harness: TestApp;
  let recorder: Recorder;

  beforeAll(async () => {
    recorder = recordingFetch({
      openpetfoodfacts: () =>
        new Response(JSON.stringify({ status: "failure" }), { status: 404 }),
      upcitemdb: () =>
        new Response(JSON.stringify({ code: "OK", total: 0, items: [] })),
      "duckduckgo.com": () => new Response(DDG_RESULTS),
      "example-feed.it": () =>
        new Response(PET_FOOD_PAGE, {
          headers: { "content-type": "text/html" },
        }),
      "chat/completions": () => new Response(JSON.stringify(MODEL_ANSWER)),
    });

    harness = await startTestApp({
      config: fullChainConfig(),
      ai: aiThatFindsNothing(),
      fetchImpl: recorder.fetchImpl,
      cache: createMemoryCacheStore(),
    });
  }, 120_000);

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    await harness.mongo.clear();
    await ensureIndexes(harness.mongo.db);
    recorder.urls.length = 0;
  });

  it("asks for the name and pays for no search", async () => {
    const result = await lookUp(harness, { barcode: UNKNOWN_BARCODE });

    expect(result).toMatchObject({
      status: "not_found",
      reason: "name_needed",
    });
    expect(callsTo(recorder, "duckduckgo")).toBe(0);
    expect(callsTo(recorder, "chat/completions")).toBe(0);
    // It is not a hole: somebody can still tell us the name.
    expect(await harness.app.repositories.lookupMisses.count()).toBe(0);
  });

  it("asks for the name even when an older search had remembered the code as a hole", async () => {
    await harness.app.productDiscovery.rememberMiss(UNKNOWN_BARCODE);

    const result = await lookUp(harness, { barcode: UNKNOWN_BARCODE });

    expect(result).toMatchObject({ reason: "name_needed" });
    expect(callsTo(recorder, "duckduckgo")).toBe(0);
  });

  it("searches by the name it is given, and files the product under the scanned code", async () => {
    const named = await lookUp(harness, {
      barcode: UNKNOWN_BARCODE,
      query: "Marca Crocchette Pollo",
    });

    expect(named.status).toBe("resolved");
    if (named.status !== "resolved") {
      return;
    }
    // The page said another code; the box in the person's hand says this one.
    expect(named.product.barcode).toBe(UNKNOWN_BARCODE);
    expect(callsTo(recorder, "duckduckgo")).toBe(1);

    // The next person to scan it finds it at step 2, with no outside call at all.
    recorder.urls.length = 0;
    const again = await lookUp(harness, { barcode: UNKNOWN_BARCODE });
    expect(again.status).toBe("resolved");
    expect(recorder.urls).toEqual([]);
  });

  it("searches by name even for a code remembered as a hole", async () => {
    await harness.app.productDiscovery.rememberMiss(UNKNOWN_BARCODE);

    const named = await lookUp(harness, {
      barcode: UNKNOWN_BARCODE,
      query: "Marca Crocchette Pollo",
    });

    expect(named.status).toBe("resolved");
    expect(await harness.app.repositories.lookupMisses.count()).toBe(0);
  });
});

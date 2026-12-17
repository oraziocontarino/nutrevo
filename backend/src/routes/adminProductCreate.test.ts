/**
 * Cataloguing a product by hand, and starting from a page.
 *
 * The person doing this walks round the shops and writes products down. Every rule
 * below is one they would otherwise find out about by losing what they typed:
 * a barcode with a wrong last digit, a product the gate will not take, one that is
 * already there. And the shortcut — paste the address, get a form — must read and
 * propose, and save nothing.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  CreateProductResponseSchema,
  DuplicateProductProblemSchema,
  ExtractProductResponseSchema,
  ValidationProblemSchema,
  type CreateProductRequest,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { engineRationale } from "../services/ai/noneAiProvider.js";
import type { AiProvider } from "../services/ai/index.js";
import {
  barcodeKey,
  CACHE_PREFIX,
  createMemoryCacheStore,
  type CacheStore,
} from "../services/cache/index.js";
import type { RecipeFromPage } from "../services/discovery/index.js";
import { signIn } from "../test/auth.js";
import { aProduct, anIngredient, constituents } from "../test/factories.js";
import { startTestApp, type TestApp } from "../test/app.js";

/** A real EAN-13: the check digit holds. */
const BARCODE = "4006381333931";

/** The same number with the last digit changed. */
const MISREAD_BARCODE = "4006381333932";

const PAGE_URL = "https://shop.example.com/crocchette-pollo";

/** A product page with a composition panel, of the kind a shop prints. */
const PAGE_HTML = `<html><head><title>Crocchette Pollo</title></head><body>
<h1>Crocchette Pollo per cani</h1>
<p>Mangime completo per cani adulti.</p>
<h2>Composizione</h2><p>Pollo fresco (30%), riso, grasso di pollo</p>
<h2>Componenti analitici</h2><p>Proteine 26%, grassi 14%, ceneri 7%</p>
</body></html>`;

const BISCUIT_HTML = `<html><body><h1>Biscotti al cioccolato</h1>
<h2>Ingredienti</h2><p>Farina, zucchero, burro, cacao</p></body></html>`;

/** What the request body is, with everything a hand-written product carries. */
function aRequest(
  overrides: Partial<CreateProductRequest> = {},
): CreateProductRequest {
  const { brand, name, species, form, lifeStage, category, targets, recipe } =
    aProduct();

  return {
    brand,
    name,
    species,
    form,
    lifeStage,
    category,
    targets,
    recipe,
    analyticalConstituents: constituents(),
    barcode: BARCODE,
    sources: [
      {
        url: "https://shop.example.com/adult-chicken",
        retrievedAt: "2026-12-17T10:00:00.000Z",
        kind: "retailer",
      },
    ],
    ...overrides,
  };
}

/** An AI that is never asked for anything but the sentence, and answers it as the engine. */
function aiThatOnlyWritesTheSentence(): AiProvider {
  return {
    name: "sentence-only",
    model: "none",
    rationaleSource: "engine",
    async searchProduct() {
      return [];
    },
    async extractRecipe() {
      throw new Error("cataloguing never asks the model to extract");
    },
    async writeRationale(product, scoreResult) {
      return engineRationale(product, scoreResult);
    },
  };
}

/** What the page reader was asked, and what it answers. */
interface ExtractorSpy {
  readonly extractor: RecipeFromPage;
  readonly calls: { pageUrl: string; croppedText: string }[];
}

function anExtractor(): ExtractorSpy {
  const calls: { pageUrl: string; croppedText: string }[] = [];
  const extractor: RecipeFromPage = {
    async extract({ pageUrl, pageTitle, croppedText }) {
      calls.push({ pageUrl, croppedText });
      return {
        ...aProduct({
          brand: "Marca di Prova",
          name: "Crocchette Pollo",
          recipe: {
            ingredients: [
              anIngredient("Pollo fresco", 1, { percentage: 30 }),
              anIngredient("Riso", 2),
            ],
            declaredPercentageCoverage: 50,
          },
          // The extractor of the chain prints the barcode the page declared, and
          // this one is misread on purpose: it must not reach the form.
          barcode: MISREAD_BARCODE,
          sources: [
            {
              url: pageUrl,
              title: pageTitle,
              retrievedAt: "2026-12-17T10:00:00.000Z",
              kind: "other",
            },
          ],
        }),
      };
    },
  };
  return { extractor, calls };
}

let harness: TestApp;
let cache: CacheStore;
let spy: ExtractorSpy;
let pages: Map<string, string>;
const fetched: string[] = [];

beforeAll(async () => {
  cache = createMemoryCacheStore();
  spy = anExtractor();
  pages = new Map([
    [PAGE_URL, PAGE_HTML],
    ["https://shop.example.com/biscotti", BISCUIT_HTML],
  ]);

  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    fetched.push(url);
    const html = pages.get(url);
    if (html === undefined) {
      return new Response("not here", { status: 404 });
    }
    return new Response(html, {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  };

  harness = await startTestApp({
    ai: aiThatOnlyWritesTheSentence(),
    cache,
    fetchImpl,
    pageExtractor: spy.extractor,
  });
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
  await cache.delete([`${CACHE_PREFIX}${barcodeKey(BARCODE)}`]);
  spy.calls.length = 0;
  fetched.length = 0;
});

async function anAdmin() {
  return signIn(harness.app, { email: "admin@example.com", role: "admin" });
}

async function create(
  payload: object,
  as?: { headers: Record<string, string> },
) {
  const caller = as ?? (await anAdmin());
  return harness.app.inject({
    method: "POST",
    url: "/api/admin/products",
    headers: caller.headers,
    payload,
  });
}

describe("cataloguing a product by hand", () => {
  it("creates it with its first evaluation, and the sentence is not the model's", async () => {
    const response = await create(aRequest());

    expect(response.statusCode).toBe(201);
    const body = CreateProductResponseSchema.parse(response.json());
    expect(body.evaluation.version).toBe(1);
    expect(body.evaluation.productId).toBe(body.product.id);
    // Nobody at a keyboard and no model wrote that sentence: `ai` would be a lie.
    expect(body.evaluation.rationaleSource).not.toBe("ai");
    expect(body.change.action).toBe("created");
    expect(body.product.sources).toHaveLength(1);

    const sheet = await harness.app.inject({
      method: "GET",
      url: `/api/products/${body.product.id}`,
    });
    expect(sheet.statusCode).toBe(200);
  });

  it("refuses a barcode with a wrong last digit and says what to do", async () => {
    const response = await create(aRequest({ barcode: MISREAD_BARCODE }));

    expect(response.statusCode).toBe(422);
    const problem = ValidationProblemSchema.parse(response.json());
    const issue = problem.issues.find((entry) => entry.path === "barcode");
    expect(issue?.key).toBe("productAdmin.gtin.checkDigit");
    await expect(harness.app.repositories.products.count()).resolves.toBe(0);
  });

  it("refuses a product the pet food gate refuses, and writes nothing", async () => {
    const response = await create(
      aRequest({
        brand: "Luce",
        name: "Lampada da scrivania",
        recipe: {
          ingredients: [anIngredient("Alluminio", 1), anIngredient("Vetro", 2)],
          declaredPercentageCoverage: 0,
        },
        analyticalConstituents: { basis: "per_100g" },
      }),
    );

    expect(response.statusCode).toBe(422);
    const problem = ValidationProblemSchema.parse(response.json());
    const issue = problem.issues.find((entry) => entry.code === "not_pet_food");
    expect(issue).toBeDefined();
    expect(issue?.key).toBe("productAdmin.recipe.notPetFood");
    // The English of the log still says what to do, for whoever reads the log.
    expect(issue?.debugMessage).toMatch(/analytical|constituents|ingredients/i);
    await expect(harness.app.repositories.products.count()).resolves.toBe(0);
    await expect(harness.app.repositories.evaluations.count()).resolves.toBe(0);
  });

  it("answers a barcode already in the catalogue with the product, not a bare conflict", async () => {
    const first = CreateProductResponseSchema.parse(
      (await create(aRequest())).json(),
    );

    const second = await create(aRequest({ name: "Altro nome" }));

    expect(second.statusCode).toBe(409);
    const problem = DuplicateProductProblemSchema.parse(second.json());
    expect(problem.existing.id).toBe(first.product.id);
    expect(problem.existing.matchedBy).toBe("barcode");
    expect(problem.existing.brand).toBe(first.product.brand);
    await expect(harness.app.repositories.products.count()).resolves.toBe(1);
  });

  it("recognises the same brand and name when there is no barcode", async () => {
    const { barcode: _barcode, ...withoutBarcode } = aRequest();
    const first = CreateProductResponseSchema.parse(
      (await create(withoutBarcode)).json(),
    );

    const second = await create(withoutBarcode);

    expect(second.statusCode).toBe(409);
    const problem = DuplicateProductProblemSchema.parse(second.json());
    expect(problem.existing.id).toBe(first.product.id);
    expect(problem.existing.matchedBy).toBe("name");
  });

  it("forgets what the cache remembered about the barcode", async () => {
    const key = `${CACHE_PREFIX}${barcodeKey(BARCODE)}`;
    await cache.set(key, JSON.stringify({ empty: true }), 600);

    await create(aRequest());

    await expect(cache.get(key)).resolves.toBeNull();
  });

  it("is for administrators only, and gives nobody else anything", async () => {
    const user = await signIn(harness.app);

    const asUser = await create(aRequest(), user);
    expect(asUser.statusCode).toBe(403);

    const asGuest = await harness.app.inject({
      method: "POST",
      url: "/api/admin/products",
      payload: aRequest(),
    });
    expect(asGuest.statusCode).toBe(401);
    await expect(harness.app.repositories.products.count()).resolves.toBe(0);
  });
});

describe("starting from an address", () => {
  async function extract(
    url: string,
    as?: { headers: Record<string, string> },
  ) {
    const caller = as ?? (await anAdmin());
    return harness.app.inject({
      method: "POST",
      url: "/api/admin/products/extract",
      headers: caller.headers,
      payload: { url },
    });
  }

  it("fills a draft from the page and saves nothing", async () => {
    const response = await extract(PAGE_URL);

    expect(response.statusCode).toBe(200);
    const { draft } = ExtractProductResponseSchema.parse(response.json());
    expect(draft.brand).toBe("Marca di Prova");
    // The source is the address that was pasted.
    expect(draft.sources[0]?.url).toBe(PAGE_URL);
    // The reader got the cropped composition, not the page.
    expect(spy.calls).toHaveLength(1);
    expect(spy.calls[0]?.croppedText).toMatch(/Composizione/i);
    // The page printed a barcode whose last digit does not hold: it is not proposed.
    expect(draft.barcode).toBeUndefined();

    await expect(harness.app.repositories.products.count()).resolves.toBe(0);
    await expect(harness.app.repositories.evaluations.count()).resolves.toBe(0);
    await expect(harness.app.repositories.productChanges.count()).resolves.toBe(
      0,
    );
  });

  it("does not call the model for a page that is not about pet food", async () => {
    const response = await extract("https://shop.example.com/biscotti");

    expect(response.statusCode).toBe(422);
    const problem = ValidationProblemSchema.parse(response.json());
    expect(problem.issues[0]?.path).toBe("url");
    expect(spy.calls).toHaveLength(0);
  });

  it("says so when the page cannot be read", async () => {
    const response = await extract("https://shop.example.com/missing");

    expect(response.statusCode).toBe(422);
    const problem = ValidationProblemSchema.parse(response.json());
    expect(problem.issues[0]?.code).toBe("page_unreadable");
    expect(spy.calls).toHaveLength(0);
  });

  it("does not reach into the machine's own network", async () => {
    const response = await extract("http://127.0.0.1:27017/");

    expect(response.statusCode).toBe(422);
    expect(fetched).toHaveLength(0);
  });

  it("is for administrators only, and reads nothing for anybody else", async () => {
    const user = await signIn(harness.app);

    const response = await extract(PAGE_URL, user);

    expect(response.statusCode).toBe(403);
    expect(fetched).toHaveLength(0);
    expect(spy.calls).toHaveLength(0);
  });
});

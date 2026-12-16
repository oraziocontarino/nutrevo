/**
 * What an administrator does to a product, and the two things that must hold after.
 *
 * **The test that counts is the first one.** A product withdrawn by an
 * administrator is scanned again, with an Open Pet Food Facts that would answer
 * happily: it must not come back. That is the trap this wave was written to close —
 * step 2 does not find a withdrawn product, the chain walks down to step 3, OPFF
 * hands it over, and the withdrawal undoes itself. The assertion is a **call
 * count**: OPFF is never reached the second time, so it is the withdrawal that
 * stopped it and not the absence of the data.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  EvaluationSchema,
  ListProductsResponseSchema,
  LookupResultSchema,
  ProductChangeSchema,
  UpdateProductResponseSchema,
  type Product,
  type ScoreResult,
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
import { signIn } from "../test/auth.js";
import { aProduct, anEvaluation, aRecipe } from "../test/factories.js";
import { startTestApp, type TestApp } from "../test/app.js";

/** A real barcode of a product Open Pet Food Facts knows. */
const KNOWN_BARCODE = "0064992280543";

/** What Open Pet Food Facts answers for it — happily, every time it is asked. */
const OPFF_ANSWER = {
  status: "success",
  product: {
    code: KNOWN_BARCODE,
    product_name: "Cat & Kitten",
    brands: "Orijen",
    categories_tags: ["en:cat-food", "en:dry-cat-food", "en:dry-pet-food"],
    ingredients_text:
      "Viande de poulet fraîche (18%), viande de dinde fraîche (7%), lentilles rouges, pois verts",
    nutrition_data_per: "100g",
    nutriments: { proteins_100g: 40, fat_100g: 20 },
  },
};

/** Why the administrator did it, long enough for the contract. */
const REASON = "I dati vengono da una pagina che descrive un altro formato";

/** Every address the chain reached, so a test can say what was *not* called. */
interface Recorder {
  readonly urls: string[];
  readonly fetchImpl: typeof fetch;
}

/** A `fetch` that answers Open Pet Food Facts and records every call. */
function recordingFetch(): Recorder {
  const urls: string[] = [];

  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    urls.push(url);

    if (url.includes("openpetfoodfacts")) {
      return new Response(JSON.stringify(OPFF_ANSWER));
    }

    throw new Error(`the chain reached an address no test configured: ${url}`);
  };

  return { urls, fetchImpl };
}

/** How many of the recorded calls went to this service. */
function callsTo(recorder: Recorder, fragment: string): number {
  return recorder.urls.filter((url) => url.includes(fragment)).length;
}

/** A provider that fails the test if the model is asked to search or extract. */
function aiThatMustNotBeAsked(): AiProvider {
  return {
    name: "must-not-be-asked",
    model: "none",
    rationaleSource: "engine",
    async searchProduct() {
      return [];
    },
    async extractRecipe() {
      throw new Error("nothing here should ever reach an extraction");
    },
    async writeRationale(
      product: Pick<Product, "brand" | "name" | "species" | "form">,
      scoreResult: ScoreResult,
    ) {
      return engineRationale(product, scoreResult);
    },
  };
}

let harness: TestApp;
let recorder: Recorder;
let cache: CacheStore;

beforeAll(async () => {
  recorder = recordingFetch();
  cache = createMemoryCacheStore();

  harness = await startTestApp({
    ai: aiThatMustNotBeAsked(),
    fetchImpl: recorder.fetchImpl,
    cache,
  });
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
  await cache.delete([`${CACHE_PREFIX}${barcodeKey(KNOWN_BARCODE)}`]);
  recorder.urls.length = 0;
});

/**
 * What the store really holds for a barcode.
 *
 * `protectCache` wraps every store the application builds and prefixes its keys,
 * so a test reading the bare store has to prefix them too — otherwise it reads
 * `null` for a key that is perfectly well there and proves nothing.
 */
async function cachedBarcode(barcode: string): Promise<string | null> {
  return cache.get(`${CACHE_PREFIX}${barcodeKey(barcode)}`);
}

/** An administrator with a token in hand. */
async function anAdmin() {
  return signIn(harness.app, { email: "admin@example.com", role: "admin" });
}

/** A scan of a barcode, by a signed in caller. */
async function scan(barcode: string) {
  const caller = await signIn(harness.app);
  const response = await harness.app.inject({
    method: "POST",
    url: "/api/lookups",
    headers: caller.headers,
    payload: { barcode },
  });

  return LookupResultSchema.parse(response.json());
}

describe("withdrawing a product", () => {
  it("does not let the next scan put it back, with an OPFF that would answer", async () => {
    // A first scan registers the product from Open Pet Food Facts, which is
    // precisely the source that would resurrect it.
    const first = await scan(KNOWN_BARCODE);
    expect(first.status).toBe("resolved");
    if (first.status !== "resolved") {
      return;
    }
    expect(callsTo(recorder, "openpetfoodfacts")).toBe(1);

    const admin = await anAdmin();
    const retired = await harness.app.inject({
      method: "POST",
      url: `/api/admin/products/${first.product.id}/retire`,
      headers: admin.headers,
      payload: { reason: REASON },
    });

    expect(retired.statusCode).toBe(200);
    const change = ProductChangeSchema.parse(retired.json());
    expect(change.action).toBe("retired");
    expect(change.actorId).toBe(admin.user.id);
    expect(change.reason).toBe(REASON);

    recorder.urls.length = 0;

    const second = await scan(KNOWN_BARCODE);

    expect(second.status).toBe("not_found");
    // The assertion the whole wave rests on: step 2 answered «withdrawn» and the
    // chain stopped there. OPFF was never asked, so it is the withdrawal that
    // held and not a gap in the data.
    expect(callsTo(recorder, "openpetfoodfacts")).toBe(0);
    expect(recorder.urls).toHaveLength(0);
  });

  it("takes it out of the catalogue, the search and its own sheet", async () => {
    const first = await scan(KNOWN_BARCODE);
    if (first.status !== "resolved") {
      expect.unreachable("the known barcode must resolve");
      return;
    }

    const admin = await anAdmin();
    await harness.app.inject({
      method: "POST",
      url: `/api/admin/products/${first.product.id}/retire`,
      headers: admin.headers,
      payload: { reason: REASON },
    });

    const sheet = await harness.app.inject({
      method: "GET",
      url: `/api/products/${first.product.id}`,
    });
    expect(sheet.statusCode).toBe(404);

    const catalogue = await harness.app.inject({
      method: "GET",
      url: "/api/products",
    });
    expect(
      ListProductsResponseSchema.parse(catalogue.json()).items,
    ).toHaveLength(0);

    const search = await harness.app.inject({
      method: "GET",
      url: "/api/products?search=Orijen",
    });
    expect(ListProductsResponseSchema.parse(search.json()).items).toHaveLength(
      0,
    );
  });

  it("keeps the document, so nothing that pointed at it is broken", async () => {
    const first = await scan(KNOWN_BARCODE);
    if (first.status !== "resolved") {
      expect.unreachable("the known barcode must resolve");
      return;
    }

    const admin = await anAdmin();
    await harness.app.inject({
      method: "POST",
      url: `/api/admin/products/${first.product.id}/retire`,
      headers: admin.headers,
      payload: { reason: REASON },
    });

    // Never a `deleteOne`: the row is still there, and so is the evaluation that
    // history and favourites point at.
    await expect(harness.app.repositories.products.count()).resolves.toBe(1);
    await expect(
      harness.app.repositories.evaluations.byId(first.evaluation.id),
    ).resolves.not.toBeNull();
  });

  it("forgets what the cache remembered about the barcode", async () => {
    const first = await scan(KNOWN_BARCODE);
    if (first.status !== "resolved") {
      expect.unreachable("the known barcode must resolve");
      return;
    }

    // The scan wrote the entry: this is what there is to forget.
    await expect(cachedBarcode(KNOWN_BARCODE)).resolves.not.toBeNull();

    const admin = await anAdmin();
    await harness.app.inject({
      method: "POST",
      url: `/api/admin/products/${first.product.id}/retire`,
      headers: admin.headers,
      payload: { reason: REASON },
    });

    await expect(cachedBarcode(KNOWN_BARCODE)).resolves.toBeNull();
  });

  it("answers the second withdrawal with a 404 instead of overwriting the first", async () => {
    const first = await scan(KNOWN_BARCODE);
    if (first.status !== "resolved") {
      expect.unreachable("the known barcode must resolve");
      return;
    }

    const admin = await anAdmin();
    const retire = async () =>
      harness.app.inject({
        method: "POST",
        url: `/api/admin/products/${first.product.id}/retire`,
        headers: admin.headers,
        payload: { reason: REASON },
      });

    expect((await retire()).statusCode).toBe(200);
    expect((await retire()).statusCode).toBe(404);
    await expect(harness.app.repositories.productChanges.count()).resolves.toBe(
      1,
    );
  });

  it("refuses a user and a guest without giving either one anything", async () => {
    const first = await scan(KNOWN_BARCODE);
    if (first.status !== "resolved") {
      expect.unreachable("the known barcode must resolve");
      return;
    }

    const caller = await signIn(harness.app);
    const asUser = await harness.app.inject({
      method: "POST",
      url: `/api/admin/products/${first.product.id}/retire`,
      headers: caller.headers,
      payload: { reason: REASON },
    });
    expect(asUser.statusCode).toBe(403);

    const asGuest = await harness.app.inject({
      method: "POST",
      url: `/api/admin/products/${first.product.id}/retire`,
      payload: { reason: REASON },
    });
    expect(asGuest.statusCode).toBe(401);

    // Neither of them changed anything: the product is still served.
    const sheet = await harness.app.inject({
      method: "GET",
      url: `/api/products/${first.product.id}`,
    });
    expect(sheet.statusCode).toBe(200);
  });
});

describe("correcting a product", () => {
  it("writes version 2 of the evaluation and leaves version 1 where it is", async () => {
    const first = await scan(KNOWN_BARCODE);
    if (first.status !== "resolved") {
      expect.unreachable("the known barcode must resolve");
      return;
    }

    const admin = await anAdmin();
    const response = await harness.app.inject({
      method: "PATCH",
      url: `/api/admin/products/${first.product.id}`,
      headers: admin.headers,
      payload: {
        reason: REASON,
        changes: { name: "Cat & Kitten 5.4 kg", recipe: aRecipe() },
      },
    });

    expect(response.statusCode).toBe(200);
    const updated = UpdateProductResponseSchema.parse(response.json());

    expect(updated.product.name).toBe("Cat & Kitten 5.4 kg");
    expect(updated.evaluation.version).toBe(2);
    expect(updated.evaluation.supersedes).toBe(first.evaluation.id);
    expect(updated.change.action).toBe("updated");
    expect(updated.change.evaluationId).toBe(updated.evaluation.id);
    expect(updated.change.actorId).toBe(admin.user.id);

    // The previous version still exists, and now knows what replaced it.
    const previous = await harness.app.repositories.evaluations.byId(
      first.evaluation.id,
    );
    expect(previous).not.toBeNull();
    expect(previous?.supersededBy).toBe(updated.evaluation.id);

    // And the one in force is the new one, for everybody who reads the sheet.
    const served = await harness.app.inject({
      method: "GET",
      url: `/api/products/${first.product.id}/evaluation`,
    });
    expect(EvaluationSchema.parse(served.json()).version).toBe(2);
  });

  it("forgets what the cache remembered about the barcode", async () => {
    const first = await scan(KNOWN_BARCODE);
    if (first.status !== "resolved") {
      expect.unreachable("the known barcode must resolve");
      return;
    }

    await expect(cachedBarcode(KNOWN_BARCODE)).resolves.not.toBeNull();

    const admin = await anAdmin();
    await harness.app.inject({
      method: "PATCH",
      url: `/api/admin/products/${first.product.id}`,
      headers: admin.headers,
      payload: { reason: REASON, changes: { name: "Cat & Kitten 5.4 kg" } },
    });

    await expect(cachedBarcode(KNOWN_BARCODE)).resolves.toBeNull();
  });

  it("works on a product with no barcode: there is nothing to forget", async () => {
    const product = await harness.app.repositories.products.insert(aProduct());
    await harness.app.repositories.evaluations.upsertFirstVersion(
      anEvaluation(product.id, product),
    );

    const admin = await anAdmin();
    const response = await harness.app.inject({
      method: "PATCH",
      url: `/api/admin/products/${product.id}`,
      headers: admin.headers,
      payload: { reason: REASON, changes: { brand: "Altra Crocchetta" } },
    });

    expect(response.statusCode).toBe(200);
    expect(
      UpdateProductResponseSchema.parse(response.json()).product.brand,
    ).toBe("Altra Crocchetta");

    // And withdrawing one without a barcode is just as quiet.
    const retired = await harness.app.inject({
      method: "POST",
      url: `/api/admin/products/${product.id}/retire`,
      headers: admin.headers,
      payload: { reason: REASON },
    });
    expect(retired.statusCode).toBe(200);
  });

  it("refuses an edit that changes nothing, and one on a withdrawn product", async () => {
    const product = await harness.app.repositories.products.insert(aProduct());
    const admin = await anAdmin();

    const empty = await harness.app.inject({
      method: "PATCH",
      url: `/api/admin/products/${product.id}`,
      headers: admin.headers,
      payload: { reason: REASON, changes: {} },
    });
    expect(empty.statusCode).toBe(422);

    await harness.app.inject({
      method: "POST",
      url: `/api/admin/products/${product.id}/retire`,
      headers: admin.headers,
      payload: { reason: REASON },
    });

    const onRetired = await harness.app.inject({
      method: "PATCH",
      url: `/api/admin/products/${product.id}`,
      headers: admin.headers,
      payload: { reason: REASON, changes: { brand: "Altra Crocchetta" } },
    });
    expect(onRetired.statusCode).toBe(404);
  });
});

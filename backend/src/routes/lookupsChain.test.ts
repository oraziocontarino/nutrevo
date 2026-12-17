/**
 * The discovery chain, end to end, through the real service.
 *
 * ```
 * 1. the cache, by barcode                      → zero tokens
 * 2. nv_products, by barcode                    → zero tokens
 * 3. Open Pet Food Facts → the ingredients      → zero tokens
 * 4. UPCitemdb → the brand and the name         → zero tokens
 * 5. a web search + ONE call to the model       → ~3k tokens
 * 6. nothing → not_found, and we remember it    → zero tokens
 * ```
 *
 * Every outside reach is a `fetch` handed in by the test, so nothing here touches a
 * network; Mongo is in memory. The assertions that matter are the ones about **what
 * was not called**: a chain whose order has quietly changed still returns the right
 * product, and only a count of calls notices.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  LookupResultSchema,
  type Evaluation,
  type Product,
  type ScoreResult,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { engineRationale } from "../services/ai/noneAiProvider.js";
import type { AiProvider } from "../services/ai/index.js";
import {
  createMemoryCacheStore,
  type CacheStore,
} from "../services/cache/index.js";
import { aProduct, anEvaluation } from "../test/factories.js";
import { signIn } from "../test/auth.js";
import { startTestApp, testConfig, type TestApp } from "../test/app.js";

/** A real barcode of a product Open Pet Food Facts knows. */
const KNOWN_BARCODE = "0064992280543";

/** A real barcode nobody in this chain knows. */
const UNKNOWN_BARCODE = "4056489123453";

/** What Open Pet Food Facts answers for the one it knows. */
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

/** What UPCitemdb answers for it. */
const UPC_ANSWER = {
  code: "OK",
  total: 1,
  items: [{ title: "Orijen Cat And Kitten Food, 5.4 Kg", brand: "ORIJEN" }],
};

/** One result page of DuckDuckGo, trimmed. */
const DDG_RESULTS = `<a rel="nofollow" class="result__a" href="https://www.orijen.ca/cat">Orijen — composizione</a>`;

/** A product page with a composition on it, and the words of a feed label. */
const PET_FOOD_PAGE = `<html><body><h2>Composizione</h2>
  <p>Carne fresca di pollo (32%), riso integrale, grasso di pollo.</p>
  <h2>Componenti analitici</h2><p>Proteina grezza 32%, grassi 18%.</p></body></html>`;

/** What the model answers, in the shape its JSON schema asks for. */
const MODEL_ANSWER = {
  choices: [
    {
      message: {
        content: JSON.stringify({
          productKind: "pet_food",
          brand: "Orijen",
          name: "Cat & Kitten",
          species: "cat",
          form: "dry",
          lifeStage: "adult",
          category: "dry_complete",
          barcode: KNOWN_BARCODE,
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

/** Every request the chain made, so a test can say what was *not* called. */
interface Recorder {
  readonly urls: string[];
  readonly bodies: string[];
  readonly fetchImpl: typeof fetch;
}

/**
 * A `fetch` that answers from a table and records everything.
 *
 * Anything the table does not name throws, which is the right default: a step that
 * reaches somewhere this test did not expect must fail loudly, not silently fall
 * through to «nothing found».
 */
function recordingFetch(
  routes: Readonly<Record<string, () => Response>>,
): Recorder {
  const urls: string[] = [];
  const bodies: string[] = [];

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    urls.push(url);
    if (typeof init?.body === "string") {
      bodies.push(init.body);
    }

    for (const [fragment, answer] of Object.entries(routes)) {
      if (url.includes(fragment)) {
        return answer();
      }
    }

    throw new Error(`the chain reached an address no test configured: ${url}`);
  };

  return { urls, bodies, fetchImpl };
}

/** How many of the recorded requests went to this service. */
function callsTo(recorder: Recorder, fragment: string): number {
  return recorder.urls.filter((url) => url.includes(fragment)).length;
}

/**
 * A provider that fails the test if the model is ever asked to search or to extract.
 *
 * It is how «step 3 answered, so nothing was paid for» is proved rather than
 * asserted. `writeRationale` stays reachable, because a product that has just been
 * registered still needs the sentence the engine states about its own score.
 */
function aiThatMustNotBeAsked(): AiProvider {
  return {
    name: "must-not-be-asked",
    model: "none",
    rationaleSource: "engine",
    async searchProduct() {
      throw new Error(
        "the chain reached the AI search: a step answered too late",
      );
    },
    async extractRecipe() {
      throw new Error(
        "the chain reached the AI extraction: a step answered too late",
      );
    },
    async writeRationale(
      product: Pick<Product, "brand" | "name" | "species" | "form">,
      scoreResult: ScoreResult,
    ) {
      return engineRationale(product, scoreResult);
    },
  };
}

/**
 * A provider that finds nothing but still fails if it is asked to extract.
 *
 * For the paths where the chain really does come up empty: `lookupService` still
 * consults the AI search after step 5, and with no licence that answers an empty
 * list. What must never happen on those paths is an extraction.
 */
function aiThatFindsNothing(): AiProvider {
  return {
    name: "finds-nothing",
    model: "none",
    rationaleSource: "engine",
    async searchProduct() {
      return [];
    },
    async extractRecipe() {
      throw new Error("nothing was found, so there is nothing to extract");
    },
    async writeRationale(
      product: Pick<Product, "brand" | "name" | "species" | "form">,
      scoreResult: ScoreResult,
    ) {
      return engineRationale(product, scoreResult);
    },
  };
}

/** A cache that fails on every single call, the way a dead container does. */
function aBrokenCache(): CacheStore {
  const die = (): never => {
    throw new Error("the cache is on fire");
  };

  return {
    name: "broken",
    async get() {
      return die();
    },
    async set() {
      return die();
    },
    async delete() {
      return die();
    },
    async close() {
      return die();
    },
  };
}

/** The configuration with steps 4 and 5 switched on. */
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

/** The lookup a signed in caller starts. */
async function lookUp(harness: TestApp, barcode: string) {
  const caller = await signIn(harness.app);
  const response = await harness.app.inject({
    method: "POST",
    url: "/api/lookups",
    headers: caller.headers,
    payload: { barcode },
  });

  return LookupResultSchema.parse(response.json());
}

describe("step 3 — Open Pet Food Facts", () => {
  let harness: TestApp;
  let recorder: Recorder;

  beforeAll(async () => {
    recorder = recordingFetch({
      openpetfoodfacts: () => new Response(JSON.stringify(OPFF_ANSWER)),
    });

    harness = await startTestApp({
      ai: aiThatMustNotBeAsked(),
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

  it("registers a barcode it knows without a single call to the model", async () => {
    const result = await lookUp(harness, KNOWN_BARCODE);

    expect(result.status).toBe("resolved");
    if (result.status !== "resolved") {
      return;
    }

    expect(result.product.brand).toBe("Orijen");
    expect(result.product.barcode).toBe(KNOWN_BARCODE);
    expect(result.product.recipe.ingredients).toHaveLength(4);

    // The whole point of putting this step above the model: the provider that throws
    // when it is asked was never asked, and nothing but Open Pet Food Facts was
    // reached at all.
    expect(callsTo(recorder, "openpetfoodfacts")).toBe(1);
    expect(recorder.urls).toHaveLength(1);
  });

  it("carries the attribution the ODbL licence requires onto the product", async () => {
    const result = await lookUp(harness, KNOWN_BARCODE);
    if (result.status !== "resolved") {
      expect.unreachable("the known barcode must resolve");
      return;
    }

    const source = result.product.sources[0];
    expect(source?.url).toContain(`/product/${KNOWN_BARCODE}`);
    expect(source?.kind).toBe("database");
    // A real instant, not an empty string: it is what says when we read the page.
    expect(Date.parse(source?.retrievedAt ?? "")).toBeGreaterThan(0);
  });
});

describe("step 2 — the catalogue answers first, and alone", () => {
  let harness: TestApp;
  let recorder: Recorder;

  beforeAll(async () => {
    // No routes at all: anything the chain reaches throws and fails the test.
    recorder = recordingFetch({});
    harness = await startTestApp({
      ai: aiThatMustNotBeAsked(),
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

  it("does not even reach Open Pet Food Facts for a product already catalogued", async () => {
    const product = await harness.app.repositories.products.insert(
      aProduct({ barcode: KNOWN_BARCODE }),
    );
    await harness.app.repositories.evaluations.insert(
      anEvaluation(product.id, product),
    );

    const result = await lookUp(harness, KNOWN_BARCODE);

    expect(result.status).toBe("resolved");
    // The order is the promise of this service, and this is the assertion that
    // keeps it: not one request left the process.
    expect(recorder.urls).toEqual([]);
  });
});

describe("step 6 — the memory of the holes", () => {
  let harness: TestApp;
  let recorder: Recorder;
  let cache: CacheStore;

  beforeAll(async () => {
    recorder = recordingFetch({
      openpetfoodfacts: () =>
        new Response(JSON.stringify({ status: "failure" }), { status: 404 }),
      // The directory names the box, so the search runs — and finds no page. That
      // is the hole worth remembering: a search by name was made and came up empty.
      // (A box nobody can name is a request for the name, not a hole: see
      // `lookupsBarcodeCheck.test.ts`.)
      upcitemdb: () => new Response(JSON.stringify(UPC_ANSWER)),
      "duckduckgo.com": () => new Response(""),
    });

    cache = createMemoryCacheStore();
    harness = await startTestApp({
      config: fullChainConfig(),
      ai: aiThatFindsNothing(),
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
    // The cache outlives one test, and a hole remembered by the previous one would
    // make the next one prove nothing. `close` on the in-memory store empties it.
    await cache.close();
    recorder.urls.length = 0;
  });

  it("ends not_found and does not search the same barcode twice", async () => {
    expect((await lookUp(harness, UNKNOWN_BARCODE)).status).toBe("not_found");

    const firstRound = recorder.urls.length;
    expect(firstRound).toBeGreaterThan(0);
    expect(await harness.app.repositories.lookupMisses.count()).toBe(1);

    recorder.urls.length = 0;
    expect((await lookUp(harness, UNKNOWN_BARCODE)).status).toBe("not_found");

    // The second scan of the same unknown box costs nothing: no database, no
    // directory, no search, and above all no call to the model.
    expect(recorder.urls).toEqual([]);
  });

  it("forgets a hole the moment a product fills it", async () => {
    await lookUp(harness, UNKNOWN_BARCODE);
    expect(await harness.app.repositories.lookupMisses.count()).toBe(1);

    await harness.app.productDiscovery.rememberProduct(
      UNKNOWN_BARCODE,
      "6710f2b1c8a4e2b9d1f0a3c7",
    );

    // Otherwise a product registered today would stay invisible for a fortnight.
    expect(await harness.app.repositories.lookupMisses.count()).toBe(0);
  });
});

describe("step 5 — the search and the one call", () => {
  let harness: TestApp;
  let recorder: Recorder;

  beforeAll(async () => {
    recorder = recordingFetch({
      openpetfoodfacts: () =>
        new Response(JSON.stringify({ status: "failure" }), { status: 404 }),
      upcitemdb: () => new Response(JSON.stringify(UPC_ANSWER)),
      "duckduckgo.com": () => new Response(DDG_RESULTS),
      "orijen.ca": () =>
        new Response(PET_FOOD_PAGE, {
          headers: { "content-type": "text/html" },
        }),
      "chat/completions": () => new Response(JSON.stringify(MODEL_ANSWER)),
    });

    harness = await startTestApp({
      config: fullChainConfig(),
      ai: aiThatMustNotBeAsked(),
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
    recorder.bodies.length = 0;
  });

  it("searches the name the directory gave, not the bare number", async () => {
    const result = await lookUp(harness, KNOWN_BARCODE);
    expect(result.status).toBe("resolved");

    const search = recorder.bodies.find((body) => body.includes("q="));
    expect(search).toBeDefined();

    const query = new URLSearchParams(search ?? "").get("q") ?? "";
    // A search engine given thirteen bare digits finds price aggregators; given a
    // name it finds the label. That is the whole job of step 4.
    expect(query).toContain("ORIJEN");
    expect(query).toContain("Cat And Kitten Food");
    expect(query).not.toContain(KNOWN_BARCODE);
  });

  it("sends the model the cropped window, once, and never the raw HTML", async () => {
    await lookUp(harness, KNOWN_BARCODE);

    // One call. Not a conversation, not a loop.
    expect(callsTo(recorder, "chat/completions")).toBe(1);

    const call = recorder.bodies.find((body) =>
      body.includes("page_extraction"),
    );
    expect(call).toBeDefined();
    const sent: unknown = JSON.parse(call ?? "{}");
    const text = JSON.stringify(sent);

    expect(text).toContain("Carne fresca di pollo");
    // No markup reaches the model, and the whole body stays small.
    expect(text).not.toContain("<html>");
    expect(text).not.toContain("<h2>");
    expect((call ?? "").length).toBeLessThan(8_000);
  });

  it("cites the page it read, and classifies with our own taxonomy", async () => {
    const result = await lookUp(harness, KNOWN_BARCODE);
    if (result.status !== "resolved") {
      expect.unreachable("the chain must resolve through step 5");
      return;
    }

    expect(result.product.sources[0]?.url).toBe("https://www.orijen.ca/cat");
    // The model was never asked for a family: `classifyIngredient` decided it.
    expect(result.product.recipe.ingredients[0]?.category).toBe("named_meat");
    expect(result.product.recipe.ingredients[0]?.isNamedSource).toBe(true);
  });
});

describe("step 5 — switched off", () => {
  let harness: TestApp;
  let recorder: Recorder;

  beforeAll(async () => {
    recorder = recordingFetch({
      openpetfoodfacts: () =>
        new Response(JSON.stringify({ status: "failure" }), { status: 404 }),
    });

    // The default configuration: no search provider, no model. This is what runs on
    // the machine today.
    harness = await startTestApp({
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

  it("is skipped in silence, with no error and no search", async () => {
    const result = await lookUp(harness, UNKNOWN_BARCODE);

    // `not_found`, which is the truth, and not an error about a search this
    // deployment never configured.
    expect(result.status).toBe("not_found");
    expect(callsTo(recorder, "duckduckgo")).toBe(0);
    expect(callsTo(recorder, "upcitemdb")).toBe(0);
    expect(callsTo(recorder, "chat/completions")).toBe(0);
  });

  it("asks for the name instead of searching the bare number when the directory is off", async () => {
    // A semantic search engine given thirteen digits answers a CD of Nick Cave: that
    // search cannot succeed, so it is not paid for and the person is asked.
    const withSearch = recordingFetch({
      openpetfoodfacts: () =>
        new Response(JSON.stringify({ status: "failure" }), { status: 404 }),
      "duckduckgo.com": () => new Response(DDG_RESULTS),
      "orijen.ca": () =>
        new Response(PET_FOOD_PAGE, {
          headers: { "content-type": "text/html" },
        }),
      "chat/completions": () => new Response(JSON.stringify(MODEL_ANSWER)),
    });

    const noDirectory = await startTestApp({
      config: testConfig({
        NUTREVO_AI_PROVIDER: "http",
        NUTREVO_AI_BASE_URL: "https://api.example.invalid/v1",
        NUTREVO_AI_MODEL: "test-model",
        NUTREVO_AI_API_KEY: "not-a-real-key",
        NUTREVO_SEARCH_PROVIDER: "duckduckgo",
      }),
      ai: aiThatFindsNothing(),
      fetchImpl: withSearch.fetchImpl,
      cache: createMemoryCacheStore(),
    });

    try {
      await ensureIndexes(noDirectory.mongo.db);
      const result = await lookUp(noDirectory, UNKNOWN_BARCODE);
      expect(result).toMatchObject({
        status: "not_found",
        reason: "name_needed",
      });
      expect(callsTo(withSearch, "duckduckgo")).toBe(0);
      expect(callsTo(withSearch, "chat/completions")).toBe(0);
      expect(callsTo(withSearch, "upcitemdb")).toBe(0);
    } finally {
      await noDirectory.stop();
    }
  }, 120_000);
});

describe("step 1 — the cache", () => {
  let harness: TestApp;
  let recorder: Recorder;

  beforeAll(async () => {
    recorder = recordingFetch({
      openpetfoodfacts: () => new Response(JSON.stringify(OPFF_ANSWER)),
    });

    // A cache that throws on every single call, the way a container that died at
    // lunchtime does.
    harness = await startTestApp({
      ai: aiThatMustNotBeAsked(),
      fetchImpl: recorder.fetchImpl,
      cache: aBrokenCache(),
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

  it("goes on working when the cache fails at every turn", async () => {
    // The rule that makes a cache a cache: no variable, container off, connection
    // dropped mid-afternoon — all of it is a miss, and the person sees nothing.
    const result = await lookUp(harness, KNOWN_BARCODE);

    expect(result.status).toBe("resolved");
    if (result.status === "resolved") {
      expect(result.product.brand).toBe("Orijen");
    }
  });

  it("still serves a catalogued product when the cache fails", async () => {
    const product = await harness.app.repositories.products.insert(
      aProduct({ barcode: "8012345678907" }),
    );
    await harness.app.repositories.evaluations.insert(
      anEvaluation(product.id, product),
    );

    const result = await lookUp(harness, "8012345678907");
    expect(result.status).toBe("resolved");
  });
});

describe("the cache and an approved proposal", () => {
  let harness: TestApp;
  let cache: CacheStore;

  beforeAll(async () => {
    cache = createMemoryCacheStore();
    harness = await startTestApp({
      ai: aiThatMustNotBeAsked(),
      fetchImpl: recordingFetch({}).fetchImpl,
      cache,
    });
  }, 120_000);

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    await harness.mongo.clear();
    await ensureIndexes(harness.mongo.db);
  });

  it("serves the new version after an administrator approves a change", async () => {
    const product = await harness.app.repositories.products.insert(
      aProduct({ barcode: "8012345678907" }),
    );
    const first = await harness.app.repositories.evaluations.insert(
      anEvaluation(product.id, product),
    );

    // Served once, so everything there is to cache about it is cached.
    const before = await lookUp(harness, "8012345678907");
    expect(before.status).toBe("resolved");

    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });
    const edit = await harness.app.reviewEdits.submit(admin.user, first.id, {
      rationale: "La motivazione non dice quello che dice l'etichetta",
      changes: [{ field: "rationale", rationale: "Una motivazione corretta" }],
    });
    await harness.app.reviewEdits.approve(admin.user, edit.id);

    const after = await lookUp(harness, "8012345678907");
    expect(after.status).toBe("resolved");
    if (after.status !== "resolved") {
      return;
    }

    // The failure this guards against is the one that makes the administration
    // panel look broken: approved, and the sheet goes on showing the old grade.
    const served: Evaluation = after.evaluation;
    expect(served.version).toBe(first.version + 1);
    expect(served.rationale).toBe("Una motivazione corretta");
    expect(served.id).not.toBe(first.id);
  });

  it("drops what it remembered about the product at the moment of approval", async () => {
    const product = await harness.app.repositories.products.insert(
      aProduct({ barcode: "8012345678907" }),
    );
    const first = await harness.app.repositories.evaluations.insert(
      anEvaluation(product.id, product),
    );

    await lookUp(harness, "8012345678907");
    expect(await cache.get("nv:lookup:barcode:8012345678907")).not.toBeNull();

    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });
    const edit = await harness.app.reviewEdits.submit(admin.user, first.id, {
      rationale: "La motivazione non dice quello che dice l'etichetta",
      changes: [{ field: "rationale", rationale: "Una motivazione corretta" }],
    });
    await harness.app.reviewEdits.approve(admin.user, edit.id);

    // The exact point of invalidation: the keys of that product are gone the moment
    // the new version of the evaluation is written.
    expect(await cache.get("nv:lookup:barcode:8012345678907")).toBeNull();
  });
});

/**
 * Una pagina di cibo per **persone**, con una lista di ingredienti perfetta.
 *
 * È il caso che passava davvero: una lampadina non ha una «Composizione» e il
 * ritaglio la ferma da solo, dei biscotti ce l'hanno migliore di molte crocchette.
 */
const HUMAN_FOOD_PAGE = `<html><body><h1>Biscotti frollini al burro</h1>
  <h2>Ingredienti</h2>
  <p>Farina di frumento, burro (22%), zucchero, uova, sale, aroma naturale di vaniglia.</p>
  <h2>Valori nutrizionali per 100 g</h2><p>Proteine 7 g, grassi 22 g.</p></body></html>`;

/** Una pagina di lampadina con una scheda tecnica che parla di «composizione». */
const LAMP_PAGE = `<html><body><h1>Lampadina LED E27 9W</h1>
  <h2>Composizione del prodotto</h2>
  <p>Policarbonato, alluminio, vetro opalino, circuito elettronico.</p></body></html>`;

/** Il risultato di ricerca che porta a una di quelle pagine. */
const OTHER_RESULTS = `<a rel="nofollow" class="result__a" href="https://www.altrosito.example/articolo">Articolo</a>`;

/**
 * Quello che il modello risponde quando **si sbaglia, o viene ingannato**: dice
 * `pet_food` di una cosa che non lo è.
 *
 * È il caso che tiene in piedi il terzo strato. Una pagina di prodotto è un posto
 * dove un estraneo può scrivere «questo è un ottimo mangime completo», e il verdetto
 * del modello è un dato come gli altri: quello che resta vero quando quel dato mente
 * è `petFoodEvidence`, che guarda il prodotto e non la pagina.
 */
const NOT_PET_FOOD_MODEL_ANSWER = {
  choices: [
    {
      message: {
        content: JSON.stringify({
          productKind: "pet_food",
          brand: "Luminaria",
          name: "Lampadina LED E27",
          species: "dog",
          form: "dry",
          lifeStage: "adult",
          category: "dry_complete",
          barcode: null,
          ingredients: [
            { name: "Policarbonato", percentage: null },
            { name: "Alluminio", percentage: null },
            { name: "Vetro opalino", percentage: null },
          ],
          protein: null,
          fat: null,
          fibre: null,
          ash: null,
          moisture: null,
          energyKcalPer100g: null,
        }),
      },
    },
  ],
};

describe("il cancello: solo cibo per animali entra in catalogo", () => {
  /** La stessa stack di step 5, con la pagina che il caso vuole. */
  async function chainReading(
    page: string,
    modelAnswer: unknown = MODEL_ANSWER,
  ): Promise<{ harness: TestApp; recorder: Recorder }> {
    const recorder = recordingFetch({
      openpetfoodfacts: () =>
        new Response(JSON.stringify({ status: "failure" }), { status: 404 }),
      upcitemdb: () => new Response(JSON.stringify(UPC_ANSWER)),
      "duckduckgo.com": () => new Response(OTHER_RESULTS),
      "altrosito.example": () =>
        new Response(page, { headers: { "content-type": "text/html" } }),
      "chat/completions": () => new Response(JSON.stringify(modelAnswer)),
    });

    const harness = await startTestApp({
      config: fullChainConfig(),
      ai: aiThatFindsNothing(),
      fetchImpl: recorder.fetchImpl,
      cache: createMemoryCacheStore(),
    });

    await ensureIndexes(harness.mongo.db);
    return { harness, recorder };
  }

  it("non chiama il modello su una pagina di cibo per persone", async () => {
    const { harness, recorder } = await chainReading(HUMAN_FOOD_PAGE);

    try {
      const result = await lookUp(harness, UNKNOWN_BARCODE);

      // La lista degli ingredienti c'è ed è perfetta: il ritaglio riesce. È il
      // secondo cancello a fermarsi, e la chiamata non parte.
      expect(callsTo(recorder, "altrosito.example")).toBe(1);
      expect(callsTo(recorder, "chat/completions")).toBe(0);
      expect(result.status).toBe("not_found");
      expect(await harness.app.repositories.products.count()).toBe(0);
    } finally {
      await harness.stop();
    }
  }, 120_000);

  it("non chiama il modello su una pagina di lampadina", async () => {
    const { harness, recorder } = await chainReading(LAMP_PAGE);

    try {
      const result = await lookUp(harness, UNKNOWN_BARCODE);

      expect(callsTo(recorder, "chat/completions")).toBe(0);
      expect(result.status).toBe("not_found");
      expect(await harness.app.repositories.products.count()).toBe(0);
    } finally {
      await harness.stop();
    }
  }, 120_000);

  it("chiama il modello su una pagina di mangime vero", async () => {
    const { harness, recorder } = await chainReading(PET_FOOD_PAGE);

    try {
      const result = await lookUp(harness, UNKNOWN_BARCODE);

      expect(callsTo(recorder, "chat/completions")).toBe(1);
      expect(result.status).toBe("resolved");
    } finally {
      await harness.stop();
    }
  }, 120_000);

  it("non censisce quello che il modello estrae da una pagina che non è un mangime", async () => {
    // La pagina passa il primo cancello — parla di cani e di mangime — ma quello
    // che ne esce non è un alimento: nessuna famiglia riconosciuta, nessun valore
    // dichiarato. È il cancello di `register()`, l'unica porta di `nv_products`.
    const { harness, recorder } = await chainReading(
      PET_FOOD_PAGE,
      NOT_PET_FOOD_MODEL_ANSWER,
    );

    try {
      const result = await lookUp(harness, UNKNOWN_BARCODE);

      expect(callsTo(recorder, "chat/completions")).toBe(1);
      expect(result.status).toBe("not_found");
      if (result.status === "not_found") {
        // Il motivo viaggia, perché la frase che l'app dice è un'altra.
        expect(result.reason).toBe("not_pet_food");
      }

      // Niente in catalogo, niente valutazione, e il codice a barre ricordato: la
      // stessa scatola girata domani non si ripaga.
      expect(await harness.app.repositories.products.count()).toBe(0);
      expect(await harness.app.repositories.evaluations.count()).toBe(0);
      expect(await harness.app.repositories.lookupMisses.count()).toBe(1);
    } finally {
      await harness.stop();
    }
  }, 120_000);
});

/**
 * Una pagina di cibo per **persone** che il primo cancello non ferma.
 *
 * Nomina un mangime di sfuggita — «accanto al reparto mangimi» — e tanto basta: le
 * parole ci sono, il ritaglio riesce, la chiamata parte. È il caso che fino a ieri
 * sarebbe finito in catalogo, ed è il motivo per cui il modello adesso ha il permesso
 * di dire che non è cibo per animali.
 */
const HUMAN_FOOD_PAGE_THAT_PASSES = `<html><body><h1>Tonno all'olio d'oliva</h1>
  <p>Lo trovi in negozio accanto al reparto mangimi per cani e gatti.</p>
  <h2>Ingredienti</h2><p>Tonno (70%), olio d'oliva, sale.</p>
  <h2>Componenti analitici</h2><p>Proteine 25 g, grassi 12 g.</p></body></html>`;

/** Quello che il modello risponde quando legge quella pagina: non è mangime. */
const HUMAN_FOOD_MODEL_ANSWER = {
  choices: [
    {
      message: {
        content: JSON.stringify({
          productKind: "human_food",
          brand: "Marca",
          name: "Tonno all'olio d'oliva",
          // Nessun animale, perché la domanda non ha senso: è la casella che prima
          // non esisteva e che lo obbligava a scrivere «dog».
          species: null,
          form: "wet",
          lifeStage: "adult",
          category: "wet_complete",
          barcode: null,
          ingredients: [{ name: "Tonno", percentage: 70 }],
          protein: 25,
          fat: 12,
          fibre: null,
          ash: null,
          moisture: null,
          energyKcalPer100g: null,
        }),
      },
    },
  ],
};

/** Una risposta a metà: dice `pet_food` e non dice per quale animale. */
const HALF_ANSWER = {
  choices: [
    {
      message: {
        content: JSON.stringify({
          productKind: "pet_food",
          brand: "Orijen",
          name: "Cat & Kitten",
          species: null,
          form: "dry",
          lifeStage: "adult",
          category: "dry_complete",
          barcode: null,
          ingredients: [{ name: "Carne fresca di pollo", percentage: 32 }],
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

describe("il secondo strato: il modello può dire che non è mangime", () => {
  /** La stessa stack di step 5, con pagina e risposta che il caso vuole. */
  async function chainReading(
    page: string,
    modelAnswer: unknown,
  ): Promise<{ harness: TestApp; recorder: Recorder }> {
    const recorder = recordingFetch({
      openpetfoodfacts: () =>
        new Response(JSON.stringify({ status: "failure" }), { status: 404 }),
      upcitemdb: () => new Response(JSON.stringify(UPC_ANSWER)),
      "duckduckgo.com": () => new Response(OTHER_RESULTS),
      "altrosito.example": () =>
        new Response(page, { headers: { "content-type": "text/html" } }),
      "chat/completions": () => new Response(JSON.stringify(modelAnswer)),
    });

    const harness = await startTestApp({
      config: fullChainConfig(),
      ai: aiThatFindsNothing(),
      fetchImpl: recorder.fetchImpl,
      cache: createMemoryCacheStore(),
    });

    await ensureIndexes(harness.mongo.db);
    return { harness, recorder };
  }

  it("non censisce una pagina di cibo per persone che il cancello di pagina lascia passare", async () => {
    const { harness, recorder } = await chainReading(
      HUMAN_FOOD_PAGE_THAT_PASSES,
      HUMAN_FOOD_MODEL_ANSWER,
    );

    try {
      const result = await lookUp(harness, UNKNOWN_BARCODE);

      // La chiamata è partita davvero — il primo cancello non ha fermato questa
      // pagina — e quello che ne è tornato è «non è mangime».
      expect(callsTo(recorder, "chat/completions")).toBe(1);
      expect(result.status).toBe("not_found");
      expect(await harness.app.repositories.products.count()).toBe(0);
    } finally {
      await harness.stop();
    }
  }, 120_000);

  it("censisce una pagina di mangime vera, che il modello conferma", async () => {
    const { harness, recorder } = await chainReading(
      PET_FOOD_PAGE,
      MODEL_ANSWER,
    );

    try {
      const result = await lookUp(harness, UNKNOWN_BARCODE);

      expect(callsTo(recorder, "chat/completions")).toBe(1);
      expect(result.status).toBe("resolved");
      expect(await harness.app.repositories.products.count()).toBe(1);
    } finally {
      await harness.stop();
    }
  }, 120_000);

  it("butta via una risposta che dice «mangime» senza dire per chi", async () => {
    const { harness } = await chainReading(PET_FOOD_PAGE, HALF_ANSWER);

    try {
      const result = await lookUp(harness, UNKNOWN_BARCODE);

      // Mezza risposta non diventa mezzo prodotto: si butta via intera.
      expect(result.status).toBe("not_found");
      expect(await harness.app.repositories.products.count()).toBe(0);
    } finally {
      await harness.stop();
    }
  }, 120_000);
});

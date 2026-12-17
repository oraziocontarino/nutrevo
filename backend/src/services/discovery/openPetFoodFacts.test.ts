/**
 * Step 3, on the shape Open Pet Food Facts really answers.
 *
 * The fixture below is a trimmed copy of a live `GET /api/v3/product/{barcode}` — the
 * field names were read off the service, not guessed — so a change in their shape
 * fails here rather than in production.
 *
 * What matters most: a product born here **carries its source**, because the data is
 * ODbL and the attribution is a condition of use; and a record missing anything the
 * contract needs answers `null` instead of being registered half way.
 */
import { describe, expect, it, vi } from "vitest";
import {
  OPFF_USER_AGENT,
  constituentsOf,
  createOpenPetFoodFacts,
  formOf,
  toNewProduct,
  type OpffResponse,
} from "./openPetFoodFacts.js";

/** When the fixture was read, so `retrievedAt` is a fact and not a clock. */
const READ_AT = new Date("2026-12-16T10:00:00.000Z");

/** A trimmed copy of what they answer for a dry cat food they know. */
function anOpffProduct(
  overrides: Readonly<Record<string, unknown>> = {},
): OpffResponse {
  return {
    status: "success",
    product: {
      code: "0064992280543",
      product_name: "Orijen Cat & Kitten",
      brands: "Orijen",
      categories_tags: [
        "en:dog-and-cat-food",
        "en:dry-pet-food",
        "en:cat-food",
        "en:dry-cat-food",
      ],
      ingredients_text:
        "Viande de poulet fraîche (18%), viande de dinde fraîche (7%), lentilles rouges, pois verts",
      image_url:
        "https://images.openpetfoodfacts.org/images/products/006/499/228/0543/front_fr.23.400.jpg",
      nutrition_data_per: "100g",
      nutriments: {
        proteins_100g: 40,
        fat_100g: 20,
        "energy-kcal_100g": 380,
      },
      ...overrides,
    },
  };
}

describe("toNewProduct", () => {
  it("builds a product the catalogue can store, from the real field names", () => {
    const product = toNewProduct(anOpffProduct(), {
      barcode: "0064992280543",
      baseUrl: "https://world.openpetfoodfacts.org",
      now: READ_AT,
    });

    expect(product).not.toBeNull();
    expect(product?.brand).toBe("Orijen");
    expect(product?.name).toBe("Orijen Cat & Kitten");
    expect(product?.species).toBe("cat");
    expect(product?.form).toBe("dry");
    expect(product?.category).toBe("dry_complete");
    expect(product?.barcode).toBe("0064992280543");
    expect(product?.recipe.ingredients).toHaveLength(4);
    expect(product?.analyticalConstituents.protein).toBe(40);
  });

  it("carries the attribution the ODbL licence requires", () => {
    const product = toNewProduct(anOpffProduct(), {
      barcode: "0064992280543",
      baseUrl: "https://world.openpetfoodfacts.org",
      now: READ_AT,
    });

    const source = product?.sources[0];
    expect(source?.url).toBe(
      "https://world.openpetfoodfacts.org/product/0064992280543",
    );
    expect(source?.retrievedAt).toBe(READ_AT.toISOString());
    expect(source?.kind).toBe("database");
  });

  it("refuses to register half a product when the composition is missing", () => {
    // Coverage is uneven because it is crowdsourced, and that is normal. What must
    // not happen is a product with no recipe being scored and published.
    expect(
      toNewProduct(anOpffProduct({ ingredients_text: undefined }), {
        barcode: "0064992280543",
        baseUrl: "https://world.openpetfoodfacts.org",
        now: READ_AT,
      }),
    ).toBeNull();
  });

  it("refuses when the tags do not say which animal or which form it is", () => {
    for (const tags of [[], ["en:cat-food"], ["en:dry-pet-food"]]) {
      expect(
        toNewProduct(anOpffProduct({ categories_tags: tags }), {
          barcode: "0064992280543",
          baseUrl: "https://world.openpetfoodfacts.org",
          now: READ_AT,
        }),
      ).toBeNull();
    }
  });
});

describe("constituentsOf", () => {
  it("ignores a panel that was not entered per 100 g", () => {
    // The live trap this exists for: a contributor enters the panel per kilogram,
    // their `_100g` values come out ten times too small, and a product scored on
    // them gets a grade about a different food.
    const panel = constituentsOf({
      nutrition_data_per: "1kg",
      nutriments: { proteins_100g: 4, fat_100g: 2 },
    });

    expect(panel).toEqual({ basis: "per_100g" });
  });
});

describe("createOpenPetFoodFacts", () => {
  it("asks with a generic User-Agent and nothing about anybody", async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify(anOpffProduct()), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );

    const client = createOpenPetFoodFacts({
      fetchImpl,
      now: () => READ_AT,
    });
    await client.byBarcode("0064992280543");

    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(String(url)).toContain("/api/v3/product/0064992280543");

    const headers = (init?.headers ?? {}) as Record<string, string>;
    expect(headers["user-agent"]).toBe(OPFF_USER_AGENT);
    // Nothing of the person holding the phone travels with the request: the values
    // are checked, not the header names, and none of them says anything about anybody.
    expect(Object.values(headers).join(" ")).not.toMatch(
      /@|mail|token|session/i,
    );
    expect(Object.keys(headers).sort()).toEqual(["accept", "user-agent"]);
  });

  it("reads a barcode they do not know as an answer, not as a breakdown", async () => {
    const client = createOpenPetFoodFacts({
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            status: "failure",
            result: { id: "product_not_found" },
          }),
          { status: 404 },
        ),
    });

    expect(await client.byBarcode("4056489123453")).toBeNull();
  });

  it("treats a network that never answers as nothing found", async () => {
    const client = createOpenPetFoodFacts({
      fetchImpl: async () => {
        throw new Error("the socket went away");
      },
    });

    expect(await client.byBarcode("0064992280543")).toBeNull();
  });
});

/**
 * La forma, letta dai tag: cane e gatto devono valere **uguale**.
 *
 * Il difetto che questo test chiude era un'asimmetria scritta a mano:
 * `en:dry-pet-food` e `en:dry-cat-food` riconosciuti, `en:dry-dog-food` no. Un secco
 * per cani cadeva dal gradino 3, che è gratis, al 5, che si paga — o in «non
 * trovato». Per questo il test non prova due casi scelti a mano ma la **simmetria**:
 * per ogni forma, ogni parola dell'animale deve dare lo stesso risultato.
 *
 * Le forme dei tag sono riscritte qui a mano di proposito. Importarle dal modulo
 * farebbe un test che non prova niente: direbbe soltanto che l'elenco è uguale a sé
 * stesso.
 */
describe("formOf: la coppia specie/forma è simmetrica", () => {
  const SHAPES = [
    { form: "treat", tag: (animal: string) => `en:${animal}-treats` },
    { form: "dry", tag: (animal: string) => `en:dry-${animal}-food` },
    { form: "wet", tag: (animal: string) => `en:wet-${animal}-food` },
  ] as const;

  const ANIMALS = ["pet", "cat", "dog"] as const;

  for (const shape of SHAPES) {
    for (const animal of ANIMALS) {
      it(`${shape.form}: riconosce ${shape.tag(animal)}`, () => {
        expect(formOf([shape.tag(animal)])).toBe(shape.form);
      });
    }

    it(`${shape.form}: cane e gatto danno lo stesso esito`, () => {
      expect(formOf([shape.tag("dog")])).toBe(formOf([shape.tag("cat")]));
    });
  }

  it("un biscotto resta un biscotto anche se il record lo chiama secco", () => {
    // `treat` vince per prima, e deve continuare a vincere: un premietto giudicato
    // con le soglie di un secco completo è giudicato per un'altra cosa.
    for (const animal of ANIMALS) {
      expect(formOf([`en:${animal}-treats`, `en:dry-${animal}-food`])).toBe(
        "treat",
      );
    }
  });

  it("tace quando i tag non dicono la forma", () => {
    expect(formOf(["en:dog-food", "en:chicken"])).toBeNull();
  });
});

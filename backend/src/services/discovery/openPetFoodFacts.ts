/**
 * Step 2 — Open Pet Food Facts, by barcode, for nothing.
 *
 * The twin of Open Food Facts for animal feed: open data, no key, no account, read
 * access over plain HTTP. For every barcode it knows it hands over the brand, the
 * name, the composition as printed, the analytical panel and a picture — which is
 * everything `nv_products` needs. **A product that comes from here costs zero tokens**,
 * and that is the whole reason this step sits above the model.
 *
 * Four things govern this file.
 *
 *  - **Attribution is not a courtesy, it is the licence.** The data is ODbL. Every
 *    product born here carries a `SourceRef` to the page it came from, with the moment
 *    it was read. That is a condition of use, so it is built in `toNewProduct` and not
 *    left to a caller to remember.
 *  - **No personal data in the headers.** Their documentation asks for a descriptive
 *    `User-Agent`; ours names the product and its version and nothing else. Never an
 *    address, never anything about whoever is scanning.
 *  - **Coverage is uneven, and that is normal.** It is crowdsourced: a missing field is
 *    not an error. A product without a readable composition is **not registered half
 *    way** — it answers `null` and the chain goes down a step.
 *  - **The answer is data, not an order.** It passes a Zod schema before anything looks
 *    at it, and nothing in it is ever executed, followed or pasted into a prompt.
 *
 * One trap worth the paragraph: `nutrition_data_per` is **not always `100g`**. A
 * contributor who entered the panel per kilogram leaves `nutriments` with `_100g`
 * values ten times too small, and a product scored on those gets a grade that is
 * simply wrong. So the panel is read **only** when the record says `100g`; otherwise
 * it is left empty and the domain estimates, which is the honest answer.
 */
import {
  AnalyticalConstituentsSchema,
  z,
  type AnalyticalConstituents,
  type LifeStage,
  type ProductCategory,
  type ProductForm,
  type Species,
} from "@nutrevo/contracts";
import type { NewProduct } from "../../repositories/index.js";
import { parseIngredientText } from "./ingredientText.js";

/** Where the database lives. No key, no account, read only. */
export const OPFF_BASE_URL = "https://world.openpetfoodfacts.org";

/**
 * How this client names itself.
 *
 * Generic on purpose: their documentation asks for something descriptive, and a
 * descriptive name is the product, not the person holding the phone.
 */
export const OPFF_USER_AGENT = "Nutrevo/0.1.0";

/** How long one lookup may take before it is given up on, in milliseconds. */
export const OPFF_TIMEOUT_MS = 8_000;

/**
 * The part of the answer we read.
 *
 * Their product record carries over two hundred keys; these are the ones that mean
 * something to us. Everything else is dropped by the schema rather than inspected.
 */
const OpffProductSchema = z.object({
  code: z.string().optional(),
  product_name: z.string().optional(),
  brands: z.string().optional(),
  quantity: z.string().optional(),
  ingredients_text: z.string().optional(),
  categories_tags: z.array(z.string()).optional(),
  image_url: z.string().optional(),
  nutrition_data_per: z.string().optional(),
  nutriments: z.record(z.string(), z.unknown()).optional(),
});

/**
 * The v3 envelope.
 *
 * `status` is `success`, `success_with_warnings` or `failure`; a barcode they do not
 * know answers `404` with `failure` and `result.id === "product_not_found"`, which is
 * an answer and not a breakdown.
 */
export const OpffResponseSchema = z.object({
  status: z.string().optional(),
  product: OpffProductSchema.optional(),
});

export type OpffResponse = z.infer<typeof OpffResponseSchema>;

/** What the client needs. Nothing secret: there is nothing to keep. */
export interface OpenPetFoodFactsOptions {
  /** Overridden by every test: no test of this project reaches the network. */
  readonly fetchImpl?: typeof fetch;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  /** The clock, so `retrievedAt` is a fact a test can assert on. */
  readonly now?: () => Date;
}

/** Step 2, as the chain uses it. */
export interface OpenPetFoodFacts {
  /**
   * The product this barcode names, ready to register, or `null`.
   *
   * `null` covers every reason alike — unknown barcode, missing composition, a body
   * that did not pass its schema, a network that did not answer — because the chain
   * does the same thing in all four cases: it goes down a step. None of them is an
   * error to put in front of somebody who scanned a box.
   */
  byBarcode(barcode: string): Promise<NewProduct | null>;
}

/** The page a human can open to check what we read, and the one the licence credits. */
export function opffProductUrl(baseUrl: string, barcode: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/product/${encodeURIComponent(barcode)}`;
}

/** A number out of the loosely typed nutriment record, when it really is one. */
function numberAt(
  nutriments: Readonly<Record<string, unknown>> | undefined,
  key: string,
): number | undefined {
  const value = nutriments?.[key];
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
}

/** The animal, from the category tags. `null` when they do not say. */
export function speciesOf(tags: readonly string[]): Species | null {
  if (tags.includes("en:cat-food")) {
    return "cat";
  }
  if (tags.includes("en:dog-food")) {
    return "dog";
  }
  return null;
}

/**
 * How a tag names the animal it is about: the generic word, or one of the two.
 *
 * Written once and used for every form, which is the whole point of this section.
 */
const TAG_ANIMALS = ["pet", "cat", "dog"] as const;

/** The three tags of one shape, one per animal word. */
function animalTags(shape: (animal: string) => string): readonly string[] {
  return TAG_ANIMALS.map((animal) => `en:${shape(animal)}`);
}

/**
 * Every tag that announces a form, in the order they are tried.
 *
 * **Built from a shape rather than listed**, and that is a correction of a real
 * defect: the hand-written list recognised `en:dry-pet-food` and `en:dry-cat-food`
 * and simply forgot `en:dry-dog-food`, so a whole slice of dry dog food fell out of
 * step 3 — the free one — and landed on step 5, which is paid for, or on «not found».
 * Nothing about dogs justified it; somebody typed two lines instead of three. A list
 * of shapes cannot have that accident: a form added here gets its three animals by
 * construction, and the test asserts the symmetry rather than two chosen cases.
 *
 * The order is precedence, and `treat` stays first on purpose: a biscuit for dogs is
 * a treat even when the record also calls it dry food, and scoring it as a complete
 * dry food would judge it against thresholds that are about a different thing.
 */
export const OPFF_FORM_TAGS: ReadonlyArray<{
  readonly form: ProductForm;
  readonly tags: readonly string[];
}> = [
  { form: "treat", tags: animalTags((animal) => `${animal}-treats`) },
  { form: "dry", tags: animalTags((animal) => `dry-${animal}-food`) },
  { form: "wet", tags: animalTags((animal) => `wet-${animal}-food`) },
];

/**
 * How the food is presented, from the category tags. `null` when they do not say.
 *
 * Not guessed, and the reason is in `scoring.ts`: the form chooses the thresholds of
 * the carbohydrate and the energy criteria. A wet food scored as dry gets a grade that
 * is not merely imprecise, it is about a different food.
 */
export function formOf(tags: readonly string[]): ProductForm | null {
  const present = new Set(tags);

  for (const { form, tags: known } of OPFF_FORM_TAGS) {
    if (known.some((tag) => present.has(tag))) {
      return form;
    }
  }

  return null;
}

/** The kind of food, which is what the rankings and the alternatives are drawn on. */
export function categoryOf(form: ProductForm): ProductCategory {
  switch (form) {
    case "dry":
      return "dry_complete";
    case "wet":
      return "wet_complete";
    case "treat":
      return "treats";
    case "raw":
      return "raw";
    case "supplement":
      return "supplements";
  }
}

/**
 * Who the food is for, from the tags.
 *
 * `adult` when nothing says otherwise, and it is a **stated default rather than a
 * reading**: Open Pet Food Facts almost never records the life stage, and the contract
 * has no «unknown». `adult` is what most of what is sold is, and it is the claim that
 * flatters a product least once `nutritionalAdequacy` reads it.
 */
export function lifeStageOf(tags: readonly string[]): LifeStage {
  if (tags.includes("en:kitten-food") || tags.includes("en:puppy-food")) {
    return "puppy_kitten";
  }
  if (
    tags.includes("en:senior-cat-food") ||
    tags.includes("en:senior-dog-food")
  ) {
    return "senior";
  }
  return "adult";
}

/** The analytical panel, read only when the record says it is per 100 g. */
export function constituentsOf(
  product: z.infer<typeof OpffProductSchema>,
): AnalyticalConstituents {
  const empty: AnalyticalConstituents = { basis: "per_100g" };

  // The trap this whole function exists for. Anything but `100g` means the `_100g`
  // values were derived from a panel entered on another basis, and scoring a product
  // on them produces a wrong grade rather than a vague one.
  if (product.nutrition_data_per !== "100g") {
    return empty;
  }

  const nutriments = product.nutriments;
  const candidate = {
    basis: "per_100g" as const,
    protein: numberAt(nutriments, "proteins_100g"),
    fat: numberAt(nutriments, "fat_100g"),
    fibre: numberAt(nutriments, "fiber_100g"),
    ash: numberAt(nutriments, "ash_100g"),
    moisture: numberAt(nutriments, "moisture_100g"),
    energyKcalPer100g: numberAt(nutriments, "energy-kcal_100g"),
  };

  // Their numbers are contributed by people, so a value out of range is normal. The
  // schema is the filter: what does not pass leaves an empty panel for the domain to
  // estimate, rather than a panel nobody checked.
  const parsed = AnalyticalConstituentsSchema.safeParse(
    Object.fromEntries(
      Object.entries(candidate).filter(([, value]) => value !== undefined),
    ),
  );

  return parsed.success ? parsed.data : empty;
}

/** The first brand of a comma separated list, as the label would print it. */
function brandOf(brands: string | undefined): string | null {
  const first = brands?.split(",")[0]?.trim();
  return first === undefined || first === "" ? null : first;
}

/** An absolute URL, or nothing. A broken picture is not worth refusing a product over. */
function imageUrlOf(value: string | undefined): string | undefined {
  return value !== undefined && z.url().safeParse(value).success
    ? value
    : undefined;
}

/**
 * The product the record describes, or `null` when it does not describe one.
 *
 * Exported so the mapping can be proved on a fixture without a client, a clock or a
 * network anywhere near it.
 */
export function toNewProduct(
  response: OpffResponse,
  options: {
    readonly barcode: string;
    readonly baseUrl: string;
    readonly now: Date;
  },
): NewProduct | null {
  const product = response.product;
  if (product === undefined) {
    return null;
  }

  const brand = brandOf(product.brands);
  const name = product.product_name?.trim();
  const tags = product.categories_tags ?? [];
  const species = speciesOf(tags);
  const form = formOf(tags);
  const recipe =
    product.ingredients_text === undefined
      ? null
      : parseIngredientText(product.ingredients_text);

  // Five things, all five or nothing. A product missing any of them would be
  // registered as a guess, and a guess in `nv_products` is served to people as a
  // fact — so it goes down a step instead.
  if (
    brand === null ||
    name === undefined ||
    name === "" ||
    species === null ||
    form === null ||
    recipe === null
  ) {
    return null;
  }

  const imageUrl = imageUrlOf(product.image_url);

  return {
    brand,
    name,
    species,
    form,
    lifeStage: lifeStageOf(tags),
    category: categoryOf(form),
    // Open Pet Food Facts does not record the claims of the label, and an empty array
    // says «none declared», which is the truth until something does.
    targets: [],
    recipe,
    analyticalConstituents: constituentsOf(product),
    barcode: options.barcode,
    sources: [
      {
        url: opffProductUrl(options.baseUrl, options.barcode),
        title: `${brand} ${name} — Open Pet Food Facts`,
        retrievedAt: options.now.toISOString(),
        // The ODbL attribution. Not optional, and not something a caller may forget:
        // it is written here, where the product is built.
        kind: "database" as const,
      },
    ],
    ...(imageUrl === undefined ? {} : { imageUrl }),
  };
}

/** Builds the client. */
export function createOpenPetFoodFacts(
  options: OpenPetFoodFactsOptions = {},
): OpenPetFoodFacts {
  const call = options.fetchImpl ?? fetch;
  const baseUrl = (options.baseUrl ?? OPFF_BASE_URL).replace(/\/+$/, "");
  const timeoutMs = options.timeoutMs ?? OPFF_TIMEOUT_MS;
  const clock = options.now ?? (() => new Date());

  return {
    async byBarcode(barcode) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);

      try {
        const response = await call(
          `${baseUrl}/api/v3/product/${encodeURIComponent(barcode)}`,
          {
            headers: {
              accept: "application/json",
              // Descriptive, and about the product only.
              "user-agent": OPFF_USER_AGENT,
            },
            signal: controller.signal,
          },
        );

        // A `404` is their «we do not know this barcode», which is an answer.
        if (!response.ok) {
          return null;
        }

        const parsed = OpffResponseSchema.safeParse(await response.json());
        if (!parsed.success) {
          return null;
        }

        return toNewProduct(parsed.data, {
          barcode,
          baseUrl,
          now: clock(),
        });
      } catch {
        // A timeout, a dropped socket, a body that is not json. None of it is worth
        // showing to somebody who scanned a box: the chain goes down a step.
        return null;
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

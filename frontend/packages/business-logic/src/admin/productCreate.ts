/**
 * Cataloguing a product by hand: what the form holds, what it sends, what it keeps.
 *
 * Everything the screens would otherwise decide — and decide twice, once for the web
 * and once for the phone — is here, as functions with no React in them.
 *
 *  - **The grade is shown before saving.** `previewDraftScore` runs `scoreRecipe` of
 *    the contracts on what is typed, the very engine the server runs after the save.
 *    The person cataloguing sees what grade they are creating.
 *  - **What is sent is not what is typed.** `readyDraft` drops the blank lines a
 *    person leaves while typing, derives the family of every ingredient with
 *    `classifyIngredient` (nobody picks one of sixteen families by hand, and the first
 *    wrong guess moves a grade), closes the gaps in the order and trims the text.
 *  - **Nothing typed is lost.** `serializeDraft` and `parseStoredDraft` are the two
 *    halves of putting a draft away and taking it back — for the call that arrives
 *    while someone is standing in a shop with a half-written product. What comes back
 *    is **data**: it passes a schema before anything reads it.
 *  - **A shop with no website still has a source.** The contract's `SourceRef` wants
 *    an absolute address, and a shelf has none; `shopSourceUrl` makes one out of the
 *    shop and the day (`urn:nutrevo:shop:…`) so the declaration is never skipped.
 */
import {
  ProductCategorySchema,
  ProductFormSchema,
  ProductTargetSchema,
  LifeStageSchema,
  SpeciesSchema,
  scoreRecipe,
  z,
  type CreateProductRequest,
  type ProductDraft,
} from "@nutrevo/contracts";
import {
  ingredientLine,
  normalizeRecipe,
  type ScoreSnapshot,
} from "./productEdit.js";

/** What the form holds: the request the server takes, as it is being typed. */
export type ProductDraftValues = CreateProductRequest;

/** A draft with nothing written, and the animal most products are for. */
export function emptyProductDraft(now: Date): ProductDraftValues {
  return {
    brand: "",
    name: "",
    species: "dog",
    form: "dry",
    lifeStage: "adult",
    category: "dry_complete",
    targets: [],
    recipe: { ingredients: [], declaredPercentageCoverage: 0 },
    analyticalConstituents: { basis: "per_100g" },
    sources: [{ url: "", retrievedAt: now.toISOString(), kind: "retailer" }],
  };
}

/**
 * The address a shelf is given.
 *
 * A URN, because it is an absolute address that is not a page: nothing will try to
 * open it, and it says what it is. The shop and the day are in it so that two shops,
 * or the same shop on two days, are two different sources.
 */
export function shopSourceUrl(shopName: string, day: string): string {
  const slug = shopName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return `urn:nutrevo:shop:${slug === "" ? "unnamed" : slug}:${day}`;
}

/** A number as the form may hold it: a number, or the text of one still being typed. */
function numberOf(value: unknown): number | undefined {
  if (typeof value === "number") {
    return value;
  }
  if (typeof value === "string") {
    const normalised = value.trim().replace(",", ".");
    const parsed = Number(normalised);
    // Text that is not a number stays out: the schema is the one to say so, and an
    // absent value is «not declared», never a silent zero.
    return normalised === "" || Number.isNaN(parsed) ? undefined : parsed;
  }
  return undefined;
}

/**
 * The request the draft comes to, ready to be validated and sent.
 *
 * Written field by field rather than as a spread: with `exactOptionalPropertyTypes`
 * a key that is «absent» and one that is «present and undefined» are different
 * things, and the contract means the first.
 */
export function readyDraft(values: ProductDraftValues): CreateProductRequest {
  const named = values.recipe.ingredients.filter(
    (line) => line.name.trim() !== "",
  );
  const recipe = normalizeRecipe({
    ...values.recipe,
    ingredients: named.map((line) => {
      const percentage = numberOf(line.percentage);
      return {
        name: line.name.trim(),
        position: line.position,
        category: line.category,
        isNamedSource: line.isNamedSource,
        ...(percentage === undefined ? {} : { percentage }),
      };
    }),
  });

  const panel = values.analyticalConstituents;
  const protein = numberOf(panel.protein);
  const fat = numberOf(panel.fat);
  const fibre = numberOf(panel.fibre);
  const ash = numberOf(panel.ash);
  const moisture = numberOf(panel.moisture);
  const energy = numberOf(panel.energyKcalPer100g);
  const constituents = {
    basis: "per_100g" as const,
    ...(protein === undefined ? {} : { protein }),
    ...(fat === undefined ? {} : { fat }),
    ...(fibre === undefined ? {} : { fibre }),
    ...(ash === undefined ? {} : { ash }),
    ...(moisture === undefined ? {} : { moisture }),
    ...(energy === undefined ? {} : { energyKcalPer100g: energy }),
  };

  const barcode = (values.barcode ?? "").replace(/\s+/g, "");

  return {
    brand: values.brand.trim(),
    name: values.name.trim(),
    species: values.species,
    form: values.form,
    lifeStage: values.lifeStage,
    category: values.category,
    targets: values.targets,
    recipe,
    analyticalConstituents: constituents,
    sources: values.sources.map((source) => {
      const title = source.title?.trim();
      return {
        url: source.url.trim(),
        retrievedAt: source.retrievedAt,
        kind: source.kind,
        ...(title === undefined || title === "" ? {} : { title }),
      };
    }),
    ...(barcode === "" ? {} : { barcode }),
    ...(values.imageUrl === undefined ? {} : { imageUrl: values.imageUrl }),
  };
}

/**
 * The grade of what is typed, or `undefined` while there is nothing to judge.
 *
 * With no ingredient the engine would still answer, and the answer would be a grade
 * for an empty bag. Saying nothing is more honest than saying a number.
 */
export function previewDraftScore(
  values: ProductDraftValues,
): ScoreSnapshot | undefined {
  const ready = readyDraft(values);
  if (ready.recipe.ingredients.length === 0) {
    return undefined;
  }

  const result = scoreRecipe({
    species: ready.species,
    form: ready.form,
    lifeStage: ready.lifeStage,
    recipe: ready.recipe,
    analyticalConstituents: ready.analyticalConstituents,
  });

  return {
    overallScore: result.overallScore,
    grade: result.grade,
    band: result.band,
  };
}

/**
 * What a number field hands to the form.
 *
 * An empty field is «not declared», which in the contract is the **absence** of the
 * value, never a zero. A comma is accepted because the person types in Italian. Text
 * that is not a number is passed on as it is, so the schema says so under the field
 * instead of this function swallowing it.
 */
export function decimalFromInput(text: string): number | string | undefined {
  const normalised = text.trim().replace(",", ".");
  if (normalised === "") {
    return undefined;
  }
  const parsed = Number(normalised);
  // A number only when it reads back exactly as typed: «12,» and «12,50» are
  // still being typed, and turning them into 12 and 12.5 would eat the comma and
  // the zero under the person's finger. `readyDraft` reads them when it counts.
  return String(parsed) === normalised ? parsed : text;
}

/** The text a number field shows for a value of the form. */
export function decimalToInput(value: number | string | undefined): string {
  if (value === undefined) {
    return "";
  }
  return typeof value === "number" ? String(value).replace(".", ",") : value;
}

/** The form, filled with what was read from a page. A draft, never a product. */
export function draftFromExtraction(read: ProductDraft): ProductDraftValues {
  return {
    brand: read.brand,
    name: read.name,
    species: read.species,
    form: read.form,
    lifeStage: read.lifeStage,
    category: read.category,
    targets: read.targets,
    recipe: read.recipe,
    analyticalConstituents: read.analyticalConstituents,
    sources: read.sources,
    ...(read.barcode === undefined ? {} : { barcode: read.barcode }),
  };
}

/**
 * Where a draft is put away: the browser's storage on the web, the phone's on the
 * phone. Strings only, so that what is kept is what `serializeDraft` made.
 */
export interface ProductDraftStorage {
  load(): Promise<string | null>;
  save(serialized: string): Promise<void>;
  clear(): Promise<void>;
}

/**
 * What a stored draft may hold, **loosely**.
 *
 * A draft is half-typed by definition — a blank ingredient, a barcode of five digits
 * — so this is not the contract's schema, which would refuse the very state it is
 * there to keep. It only insists that every field has the type the form gives it, and
 * the family of each ingredient is derived again on the way in.
 */
const StoredDraftSchema = z.object({
  brand: z.string(),
  name: z.string(),
  species: SpeciesSchema,
  form: ProductFormSchema,
  lifeStage: LifeStageSchema,
  category: ProductCategorySchema,
  targets: z.array(ProductTargetSchema),
  barcode: z.string().optional(),
  ingredients: z.array(
    z.object({ name: z.string(), percentage: z.number().optional() }),
  ),
  constituents: z.object({
    protein: z.number().optional(),
    fat: z.number().optional(),
    fibre: z.number().optional(),
    ash: z.number().optional(),
    moisture: z.number().optional(),
    energyKcalPer100g: z.number().optional(),
  }),
  sources: z
    .array(
      z.object({
        url: z.string(),
        title: z.string().optional(),
        retrievedAt: z.string(),
        kind: z.enum(["manufacturer", "retailer", "database", "other"]),
      }),
    )
    .min(1),
});

/**
 * Whether there is nothing on the form worth keeping.
 *
 * Putting away an empty form would make the next opening say «we took your draft
 * back» about nothing; a form emptied on purpose should let go of the old draft.
 */
export function isBlankDraft(values: ProductDraftValues): boolean {
  const source = values.sources[0];
  return (
    values.brand.trim() === "" &&
    values.name.trim() === "" &&
    (values.barcode ?? "").trim() === "" &&
    values.recipe.ingredients.every((line) => line.name.trim() === "") &&
    Object.values(values.analyticalConstituents).every(
      (entry) => entry === undefined || entry === "per_100g",
    ) &&
    (source === undefined || source.url.trim() === "")
  );
}

/** The text a draft is kept as. */
export function serializeDraft(values: ProductDraftValues): string {
  const { analyticalConstituents: panel } = values;

  return JSON.stringify({
    brand: values.brand,
    name: values.name,
    species: values.species,
    form: values.form,
    lifeStage: values.lifeStage,
    category: values.category,
    targets: values.targets,
    ...(values.barcode === undefined ? {} : { barcode: values.barcode }),
    ingredients: values.recipe.ingredients.map((line) => ({
      name: line.name,
      ...(line.percentage === undefined ? {} : { percentage: line.percentage }),
    })),
    constituents: {
      ...(panel.protein === undefined ? {} : { protein: panel.protein }),
      ...(panel.fat === undefined ? {} : { fat: panel.fat }),
      ...(panel.fibre === undefined ? {} : { fibre: panel.fibre }),
      ...(panel.ash === undefined ? {} : { ash: panel.ash }),
      ...(panel.moisture === undefined ? {} : { moisture: panel.moisture }),
      ...(panel.energyKcalPer100g === undefined
        ? {}
        : { energyKcalPer100g: panel.energyKcalPer100g }),
    },
    sources: values.sources,
  });
}

/** The draft a stored text holds, or `null` when it holds none. */
export function parseStoredDraft(
  serialized: string | null,
): ProductDraftValues | null {
  if (serialized === null) {
    return null;
  }

  let raw: unknown;
  try {
    raw = JSON.parse(serialized);
  } catch {
    return null;
  }

  const parsed = StoredDraftSchema.safeParse(raw);
  if (!parsed.success) {
    return null;
  }

  const stored = parsed.data;
  return {
    brand: stored.brand,
    name: stored.name,
    species: stored.species,
    form: stored.form,
    lifeStage: stored.lifeStage,
    category: stored.category,
    targets: stored.targets,
    recipe: {
      ingredients: stored.ingredients.map((line, index) =>
        ingredientLine(line.name, index + 1, line.percentage),
      ),
      declaredPercentageCoverage: 0,
    },
    analyticalConstituents: { basis: "per_100g", ...stored.constituents },
    sources: stored.sources,
    ...(stored.barcode === undefined ? {} : { barcode: stored.barcode }),
  };
}

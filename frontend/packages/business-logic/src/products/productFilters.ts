/**
 * The catalogue filters, as data: no React here, and no URL either.
 *
 * **A filter you cannot send to a friend in a link is not a filter.** That is the whole
 * reason this module exists and is pure: the state of the filters belongs in the URL of
 * the web app and in the navigation parameters of the mobile one, and what travels
 * between that place and the API is a plain `Record<string, string>`. Writing it and
 * reading it back is the only tricky part — the `targets` are a CSV, combined with
 * **AND** by the server — so it is written once, here, and proved by a test.
 *
 * Reading never throws and never guesses: a value the contract does not know is
 * dropped. A link someone edited by hand, or one left over from an older version of the
 * app, has to open on a usable screen rather than on an error.
 *
 * The round trip is stable: `fromParams(toParams(f))` gives back `f`, `targets` in the
 * order of the contract, so two equal selections always write the same link.
 */
import type { ZodType } from "zod";
import {
  LifeStageSchema,
  ProductCategorySchema,
  ProductFormSchema,
  ProductTargetSchema,
  SpeciesSchema,
  type LifeStage,
  type ProductCategory,
  type ProductForm,
  type ProductTarget,
  type Species,
} from "@nutrevo/contracts";

/** What the user has narrowed the catalogue down to. */
export interface ProductFilters {
  /** The animal. On the screen it is a pair of always visible pills. */
  readonly species?: Species;
  readonly form?: ProductForm;
  readonly lifeStage?: LifeStage;
  readonly category?: ProductCategory;
  /** Needs, combined with AND: a product is kept only when it holds all of them. */
  readonly targets: readonly ProductTarget[];
}

/** No filter at all. A constant, so that «empty» is one object and not many. */
export const EMPTY_PRODUCT_FILTERS: ProductFilters = Object.freeze({
  targets: Object.freeze([]),
}) as ProductFilters;

/** The names the filters travel under, in a query string or in a route's parameters. */
export const PRODUCT_FILTER_PARAMS = Object.freeze({
  species: "species",
  form: "form",
  lifeStage: "lifeStage",
  category: "category",
  targets: "targets",
});

/** Parameters as they are read: what is absent and what is empty are the same thing. */
export type ProductFilterParams = Readonly<
  Record<string, string | undefined | null>
>;

/**
 * The filters written as parameters. Only what is set is written: a dimension nobody
 * touched leaves no key, so an empty selection gives an empty record and a bare link.
 */
export function productFiltersToParams(
  filters: ProductFilters,
): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.species !== undefined) {
    params[PRODUCT_FILTER_PARAMS.species] = filters.species;
  }
  if (filters.form !== undefined) {
    params[PRODUCT_FILTER_PARAMS.form] = filters.form;
  }
  if (filters.lifeStage !== undefined) {
    params[PRODUCT_FILTER_PARAMS.lifeStage] = filters.lifeStage;
  }
  if (filters.category !== undefined) {
    params[PRODUCT_FILTER_PARAMS.category] = filters.category;
  }
  if (filters.targets.length > 0) {
    params[PRODUCT_FILTER_PARAMS.targets] = normalizeTargets(
      filters.targets,
    ).join(",");
  }
  return params;
}

/** The filters read back from parameters. Whatever is unreadable is simply not there. */
export function productFiltersFromParams(
  params: ProductFilterParams,
): ProductFilters {
  const species = readOne(SpeciesSchema, params[PRODUCT_FILTER_PARAMS.species]);
  const form = readOne(ProductFormSchema, params[PRODUCT_FILTER_PARAMS.form]);
  const lifeStage = readOne(
    LifeStageSchema,
    params[PRODUCT_FILTER_PARAMS.lifeStage],
  );
  const category = readOne(
    ProductCategorySchema,
    params[PRODUCT_FILTER_PARAMS.category],
  );

  return {
    ...(species !== undefined && { species }),
    ...(form !== undefined && { form }),
    ...(lifeStage !== undefined && { lifeStage }),
    ...(category !== undefined && { category }),
    targets: parseTargets(params[PRODUCT_FILTER_PARAMS.targets]),
  };
}

/** One value of a closed list, or nothing when the parameter said something else. */
function readOne<T extends string>(
  schema: ZodType<T>,
  raw: string | undefined | null,
): T | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  const parsed = schema.safeParse(raw.trim());
  return parsed.success ? parsed.data : undefined;
}

/**
 * The filters as `listProducts` wants them: the same keys, with the `targets` already
 * joined. It is the piece a screen hands straight to the query hook.
 */
export interface ProductFiltersQuery {
  species?: Species;
  form?: ProductForm;
  lifeStage?: LifeStage;
  category?: ProductCategory;
  /** Comma separated, exactly as the contract's `targets` parameter is spelled. */
  targets?: string;
}

export function productFiltersToQuery(
  filters: ProductFilters,
): ProductFiltersQuery {
  const targets = normalizeTargets(filters.targets);
  return {
    ...(filters.species !== undefined && { species: filters.species }),
    ...(filters.form !== undefined && { form: filters.form }),
    ...(filters.lifeStage !== undefined && { lifeStage: filters.lifeStage }),
    ...(filters.category !== undefined && { category: filters.category }),
    ...(targets.length > 0 && { targets: targets.join(",") }),
  };
}

/**
 * How many filters are on. Every target counts for one: the user chose seven things,
 * and a badge that said «1» for all of them would be telling them something else.
 */
export function countActiveProductFilters(filters: ProductFilters): number {
  const single = [
    filters.species,
    filters.form,
    filters.lifeStage,
    filters.category,
  ].filter((value) => value !== undefined).length;
  return single + normalizeTargets(filters.targets).length;
}

export function isEmptyProductFilters(filters: ProductFilters): boolean {
  return countActiveProductFilters(filters) === 0;
}

/** Deduplicated and in the order of the contract, so the same choice writes the same link. */
function normalizeTargets(
  targets: readonly ProductTarget[],
): readonly ProductTarget[] {
  return ProductTargetSchema.options.filter((option) =>
    targets.includes(option),
  );
}

function parseTargets(
  raw: string | undefined | null,
): readonly ProductTarget[] {
  if (typeof raw !== "string" || raw.trim() === "") {
    return EMPTY_PRODUCT_FILTERS.targets;
  }
  const found: ProductTarget[] = [];
  for (const entry of raw.split(",")) {
    const parsed = ProductTargetSchema.safeParse(entry.trim());
    if (parsed.success) {
      found.push(parsed.data);
    }
  }
  return normalizeTargets(found);
}

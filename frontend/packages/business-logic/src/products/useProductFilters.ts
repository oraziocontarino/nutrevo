/**
 * The filters of the catalogue, driven from outside.
 *
 * **This hook holds no state of its own, and that is the point.** It takes a `value`
 * and an `onChange` and does nothing else: the filters live where a link can carry
 * them — `useSearchParams` on the web, the route's parameters on mobile — and the app
 * is what ties them to this hook. A filter that cannot be sent to a friend in a link is
 * not a filter, and the moment this hook keeps a `useState` of its own that is exactly
 * what it becomes.
 *
 * So: **no react-router here, and no URL.** This package knows neither. Whoever is
 * tempted to «just read the query string here» is about to make the web version and the
 * mobile version two different features. Read `productFilters.ts` instead — writing the
 * filters to parameters and back is already done there, and is pure.
 *
 * Every action is a **toggle**: choosing what is already chosen clears it. That is what
 * the interface does anyway — the Dog and Cat pills are pressed to turn them off as
 * well as on — and it saves every screen from writing «if it is already this one, pass
 * undefined».
 */
import { useCallback, useMemo } from "react";
import type {
  LifeStage,
  ProductCategory,
  ProductForm,
  ProductTarget,
  Species,
} from "@nutrevo/contracts";
import {
  countActiveProductFilters,
  isEmptyProductFilters,
  productFiltersToQuery,
  EMPTY_PRODUCT_FILTERS,
  type ProductFilters,
  type ProductFiltersQuery,
} from "./productFilters.js";

export interface ProductFiltersOptions {
  /** The filters as they are right now, read from the URL or the route. */
  value: ProductFilters;
  /** Where the next filters go. The caller writes them back where they came from. */
  onChange: (next: ProductFilters) => void;
}

export interface ProductFiltersControl {
  filters: ProductFilters;
  toggleSpecies: (value: Species) => void;
  toggleForm: (value: ProductForm) => void;
  toggleLifeStage: (value: LifeStage) => void;
  toggleCategory: (value: ProductCategory) => void;
  /** Adds the need, or takes it away when it is already among them. */
  toggleTarget: (value: ProductTarget) => void;
  isTargetSelected: (value: ProductTarget) => boolean;
  /** How many filters are on, every need counted one by one. */
  activeCount: number;
  isEmpty: boolean;
  clear: () => void;
  /** Ready for `useProductSearch` and for `listProducts`: the `targets` already joined. */
  query: ProductFiltersQuery;
}

export function useProductFilters(
  options: ProductFiltersOptions,
): ProductFiltersControl {
  const { value, onChange } = options;

  const toggleSpecies = useCallback(
    (next: Species) => {
      onChange(
        next === value.species
          ? withoutKey(value, "species")
          : { ...value, species: next },
      );
    },
    [onChange, value],
  );

  const toggleForm = useCallback(
    (next: ProductForm) => {
      onChange(
        next === value.form
          ? withoutKey(value, "form")
          : { ...value, form: next },
      );
    },
    [onChange, value],
  );

  const toggleLifeStage = useCallback(
    (next: LifeStage) => {
      onChange(
        next === value.lifeStage
          ? withoutKey(value, "lifeStage")
          : { ...value, lifeStage: next },
      );
    },
    [onChange, value],
  );

  const toggleCategory = useCallback(
    (next: ProductCategory) => {
      onChange(
        next === value.category
          ? withoutKey(value, "category")
          : { ...value, category: next },
      );
    },
    [onChange, value],
  );

  const toggleTarget = useCallback(
    (next: ProductTarget) => {
      const held = value.targets.includes(next);
      onChange({
        ...value,
        targets: held
          ? value.targets.filter((target) => target !== next)
          : [...value.targets, next],
      });
    },
    [onChange, value],
  );

  const isTargetSelected = useCallback(
    (target: ProductTarget) => value.targets.includes(target),
    [value.targets],
  );

  const clear = useCallback(() => {
    onChange(EMPTY_PRODUCT_FILTERS);
  }, [onChange]);

  const query = useMemo(() => productFiltersToQuery(value), [value]);

  return {
    filters: value,
    toggleSpecies,
    toggleForm,
    toggleLifeStage,
    toggleCategory,
    toggleTarget,
    isTargetSelected,
    activeCount: countActiveProductFilters(value),
    isEmpty: isEmptyProductFilters(value),
    clear,
    query,
  };
}

/**
 * The same filters without one dimension. The key is **removed**, not set to
 * `undefined`: with `exactOptionalPropertyTypes` the two are not the same thing, and a
 * key holding `undefined` would be written into the link as an empty parameter.
 */
function withoutKey(
  filters: ProductFilters,
  key: "species" | "form" | "lifeStage" | "category",
): ProductFilters {
  return {
    ...(key !== "species" &&
      filters.species !== undefined && { species: filters.species }),
    ...(key !== "form" && filters.form !== undefined && { form: filters.form }),
    ...(key !== "lifeStage" &&
      filters.lifeStage !== undefined && { lifeStage: filters.lifeStage }),
    ...(key !== "category" &&
      filters.category !== undefined && { category: filters.category }),
    targets: filters.targets,
  };
}

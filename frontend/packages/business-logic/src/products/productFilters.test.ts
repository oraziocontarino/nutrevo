/**
 * The filters have to survive a link.
 *
 * Writing them and reading them back is the whole feature: a selection that does not
 * come back out of the URL is a selection the user cannot share, and a link somebody
 * edited by hand has to open on a usable screen instead of on an error.
 */
import { describe, expect, it } from "vitest";
import {
  countActiveProductFilters,
  isEmptyProductFilters,
  productFiltersFromParams,
  productFiltersToParams,
  productFiltersToQuery,
  EMPTY_PRODUCT_FILTERS,
  type ProductFilters,
} from "./productFilters.js";

const full: ProductFilters = {
  species: "cat",
  form: "dry",
  lifeStage: "adult",
  category: "dry_complete",
  targets: ["indoor", "neutered"],
};

describe("productFiltersToParams", () => {
  it("writes nothing for a selection that is empty", () => {
    expect(productFiltersToParams(EMPTY_PRODUCT_FILTERS)).toEqual({});
  });

  it("writes one key per dimension, and the needs as one CSV", () => {
    expect(productFiltersToParams(full)).toEqual({
      species: "cat",
      form: "dry",
      lifeStage: "adult",
      category: "dry_complete",
      targets: "neutered,indoor",
    });
  });

  it("writes the same link for the same selection, whatever order it was clicked in", () => {
    const clickedTheOtherWay: ProductFilters = {
      ...full,
      targets: ["neutered", "indoor"],
    };
    expect(productFiltersToParams(clickedTheOtherWay)).toEqual(
      productFiltersToParams(full),
    );
  });
});

describe("productFiltersFromParams", () => {
  it("reads back exactly what was written", () => {
    expect(productFiltersFromParams(productFiltersToParams(full))).toEqual({
      ...full,
      // In the order of the contract, which is the order the link holds.
      targets: ["neutered", "indoor"],
    });
  });

  it("drops what the contract does not know instead of refusing the link", () => {
    expect(
      productFiltersFromParams({
        species: "dragon",
        form: "dry",
        lifeStage: "",
        targets: "indoor,unicorn,neutered",
      }),
    ).toEqual({ form: "dry", targets: ["neutered", "indoor"] });
  });

  it("reads an absent, empty or repeated list as the list it means", () => {
    expect(productFiltersFromParams({}).targets).toEqual([]);
    expect(productFiltersFromParams({ targets: "" }).targets).toEqual([]);
    expect(
      productFiltersFromParams({ targets: " indoor , indoor " }).targets,
    ).toEqual(["indoor"]);
  });

  it("leaves no key at all for a dimension nobody chose", () => {
    const read = productFiltersFromParams({ targets: "indoor" });
    // Not `{ species: undefined }`: with `exactOptionalPropertyTypes` the two are not
    // the same thing, and the second one writes an empty parameter back into the link.
    expect(Object.keys(read)).toEqual(["targets"]);
  });
});

describe("productFiltersToQuery", () => {
  it("speaks the terms of listProducts, with the needs already joined", () => {
    expect(productFiltersToQuery(full)).toEqual({
      species: "cat",
      form: "dry",
      lifeStage: "adult",
      category: "dry_complete",
      targets: "neutered,indoor",
    });
  });

  it("asks for nothing when nothing is filtered", () => {
    expect(productFiltersToQuery(EMPTY_PRODUCT_FILTERS)).toEqual({});
  });
});

describe("counting", () => {
  it("counts every need on its own: seven choices are not one filter", () => {
    expect(countActiveProductFilters(full)).toBe(6);
    expect(countActiveProductFilters({ species: "dog", targets: [] })).toBe(1);
    expect(countActiveProductFilters(EMPTY_PRODUCT_FILTERS)).toBe(0);
  });

  it("calls empty what writes an empty link", () => {
    expect(isEmptyProductFilters(EMPTY_PRODUCT_FILTERS)).toBe(true);
    expect(isEmptyProductFilters({ targets: ["hairball"] })).toBe(false);
  });
});

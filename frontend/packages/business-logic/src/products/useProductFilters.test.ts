/**
 * The hook keeps nothing: every action comes back out as an `onChange`.
 *
 * That is what these tests are really about. If one of them ever passes without
 * `onChange` having been called, somebody has put a `useState` in there and the
 * filters have stopped living in the URL.
 */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  EMPTY_PRODUCT_FILTERS,
  type ProductFilters,
} from "./productFilters.js";
import { useProductFilters } from "./useProductFilters.js";

function mount(value: ProductFilters) {
  const onChange = vi.fn();
  const rendered = renderHook(() => useProductFilters({ value, onChange }));
  return { ...rendered, onChange };
}

describe("useProductFilters", () => {
  it("chooses a species, and un-chooses the same one", () => {
    const first = mount(EMPTY_PRODUCT_FILTERS);
    act(() => {
      first.result.current.toggleSpecies("dog");
    });
    expect(first.onChange).toHaveBeenCalledWith({
      species: "dog",
      targets: [],
    });

    const again = mount({ species: "dog", targets: [] });
    act(() => {
      again.result.current.toggleSpecies("dog");
    });
    // The key is gone, not set to `undefined`: that is what keeps the link clean.
    const [next] = again.onChange.mock.calls[0] ?? [];
    expect(next).toEqual({ targets: [] });
    expect(Object.keys(next as object)).toEqual(["targets"]);
  });

  it("swaps one value for another inside the same dimension", () => {
    const { result, onChange } = mount({ species: "dog", targets: [] });
    act(() => {
      result.current.toggleSpecies("cat");
    });
    expect(onChange).toHaveBeenCalledWith({ species: "cat", targets: [] });
  });

  it("adds a need and takes it away again", () => {
    const added = mount(EMPTY_PRODUCT_FILTERS);
    act(() => {
      added.result.current.toggleTarget("indoor");
    });
    expect(added.onChange).toHaveBeenCalledWith({ targets: ["indoor"] });

    const removed = mount({ targets: ["indoor", "neutered"] });
    act(() => {
      removed.result.current.toggleTarget("indoor");
    });
    expect(removed.onChange).toHaveBeenCalledWith({ targets: ["neutered"] });
  });

  it("says how many filters are on, and when none is", () => {
    const { result } = mount({
      species: "cat",
      lifeStage: "senior",
      targets: ["indoor", "hairball"],
    });
    expect(result.current.activeCount).toBe(4);
    expect(result.current.isEmpty).toBe(false);

    const { result: empty } = mount(EMPTY_PRODUCT_FILTERS);
    expect(empty.current.activeCount).toBe(0);
    expect(empty.current.isEmpty).toBe(true);
  });

  it("clears everything at once", () => {
    const { result, onChange } = mount({ species: "cat", targets: ["indoor"] });
    act(() => {
      result.current.clear();
    });
    expect(onChange).toHaveBeenCalledWith(EMPTY_PRODUCT_FILTERS);
  });

  it("hands the call the query it needs, needs already joined", () => {
    const { result } = mount({
      species: "cat",
      targets: ["indoor", "neutered"],
    });
    expect(result.current.query).toEqual({
      species: "cat",
      targets: "neutered,indoor",
    });
  });
});

/**
 * The regression this file exists for: Ctrl+A in a `ListBox` used to report an
 * empty selection. react-aria says `"all"`; the component used to answer `[]`.
 *
 * Pure functions, no DOM: the bug was never in the rendering, it was in the
 * translation between react-aria's `Selection` and ours.
 */
import { describe, expect, it } from "vitest";
import {
  fromListBoxSelection,
  toListBoxSelection,
  type ListBoxSelection,
} from "./listBoxSelection";

describe("toListBoxSelection", () => {
  it('keeps "select all" as "all", it does not flatten it to nothing', () => {
    expect(toListBoxSelection("all")).toEqual({ type: "all" });
  });

  it("turns a set of keys into the keys, in order", () => {
    expect(toListBoxSelection(new Set(["beta", "alpha"]))).toEqual({
      type: "keys",
      keys: ["beta", "alpha"],
    });
  });

  it("reports an empty set as no keys, which is not the same as all", () => {
    expect(toListBoxSelection(new Set())).toEqual({ type: "keys", keys: [] });
  });

  it("stringifies the numeric keys react-aria is allowed to hand back", () => {
    expect(toListBoxSelection(new Set([1, 2]))).toEqual({
      type: "keys",
      keys: ["1", "2"],
    });
  });
});

describe("fromListBoxSelection", () => {
  it('sends "all" back to react-aria as "all"', () => {
    expect(fromListBoxSelection({ type: "all" })).toBe("all");
  });

  it("sends keys back as a set", () => {
    expect(fromListBoxSelection({ type: "keys", keys: ["a", "b"] })).toEqual(
      new Set(["a", "b"]),
    );
  });
});

describe("the two directions are each other's inverse", () => {
  const cases: readonly ListBoxSelection[] = [
    { type: "all" },
    { type: "keys", keys: [] },
    { type: "keys", keys: ["a", "b", "c"] },
  ];

  for (const selection of cases) {
    it(`round trips ${JSON.stringify(selection)}`, () => {
      expect(toListBoxSelection(fromListBoxSelection(selection))).toEqual(
        selection,
      );
    });
  }
});

/**
 * A ranking is the pair (category, species), and the hook refuses to ask for half
 * of one.
 *
 * The test that matters here is the second: before the pair became the identity of
 * a ranking the species was dropped on the way, the server guessed one, and a line
 * that announced two cat foods opened a list of seven mostly made for dogs. What
 * stops that from coming back is that the request carries the species — so that is
 * what is asserted, on the URL the hook actually sends.
 */
import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ProductCategory, Species } from "@nutrevo/contracts";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import { useRanking } from "./useRanking.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useRanking", () => {
  it("asks for the pair it was given, species included", async () => {
    const calls = installFetch(() =>
      json({
        items: [],
        meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
        category: {
          categoryKey: "dry_complete",
          species: "cat",
          productCount: 0,
        },
      }),
    );

    const { result } = renderHookWithStore(() =>
      useRanking("dry_complete", "cat"),
    );

    await waitFor(() => {
      expect(result.current.category?.species).toBe("cat");
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.path).toBe("/api/rankings/dry_complete");
    // The species is the half of the pair that used to get lost between the two
    // screens; this is where it has to show up.
    expect(calls[0]?.search.get("species")).toBe("cat");
  });

  it("asks nothing while either half of the pair is missing", async () => {
    const calls = installFetch(() => json({}));

    const { result, rerender } = renderHookWithStore(
      ({
        categoryKey,
        species,
      }: {
        categoryKey: ProductCategory | undefined;
        species: Species | undefined;
      }) => useRanking(categoryKey, species),
      {
        initialProps: {
          categoryKey: undefined as ProductCategory | undefined,
          species: undefined as Species | undefined,
        },
      },
    );

    expect(calls).toHaveLength(0);

    // Half a pair is not a ranking: neither half on its own may send a request.
    rerender({ categoryKey: "dry_complete", species: undefined });
    await Promise.resolve();
    expect(calls).toHaveLength(0);

    rerender({ categoryKey: undefined, species: "cat" });
    await Promise.resolve();
    expect(calls).toHaveLength(0);
    expect(result.current.entries).toEqual([]);
  });
});

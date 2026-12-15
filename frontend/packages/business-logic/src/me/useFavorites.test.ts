/**
 * The heart has to fill the moment it is tapped, and the list has to stay the
 * server's. Those two are in tension, and this is where the tension is checked.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import { anEvaluation } from "../test/fixtures.js";
import { useFavorites } from "./useFavorites.js";

const PRODUCT_ID = "6710f2b1c8a4e2b9d1f0a3c2";

const emptyPage = { items: [], meta: { page: 1, pageSize: 20, total: 0 } };

const onePage = {
  items: [
    {
      id: "6710f2b1c8a4e2b9d1f0a3f1",
      product: { id: PRODUCT_ID },
      evaluation: anEvaluation(),
      addedAt: "2026-03-14T08:00:00.000Z",
    },
  ],
  meta: { page: 1, pageSize: 20, total: 1 },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useFavorites", () => {
  it("says yes as soon as it is asked, before the server has answered", async () => {
    let release: (() => void) | undefined;
    const listed = [emptyPage, onePage];
    let listings = 0;

    installFetch(async (request) => {
      if (request.method === "PUT") {
        await new Promise<void>((resolve) => {
          release = resolve;
        });
        return json({ id: "6710f2b1c8a4e2b9d1f0a3f1" }, 201);
      }
      const page = listed[Math.min(listings, listed.length - 1)];
      listings += 1;
      return json(page);
    });

    const { result } = renderHookWithStore(() => useFavorites());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.isFavorite(PRODUCT_ID)).toBe(false);

    act(() => {
      result.current.add(PRODUCT_ID);
    });

    // The request has not come back, and the heart is already full.
    expect(result.current.isFavorite(PRODUCT_ID)).toBe(true);
    expect(result.current.pendingIds).toEqual([PRODUCT_ID]);

    // The request leaves on a later tick than the tap: wait for it before letting
    // the server answer, or the test would release a promise nobody is holding.
    await waitFor(() => {
      expect(release).toBeDefined();
    });
    await act(async () => {
      release?.();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(result.current.pendingIds).toEqual([]);
    });
    await waitFor(() => {
      expect(result.current.isFavorite(PRODUCT_ID)).toBe(true);
    });
  });

  it("takes the list from the cache, not from a copy of its own", async () => {
    installFetch(() => json(onePage));

    const { result } = renderHookWithStore(() => useFavorites());

    await waitFor(() => {
      expect(result.current.favorites).toHaveLength(1);
    });
    expect(result.current.favorites[0]?.product.id).toBe(PRODUCT_ID);
    expect(result.current.isFavorite("6710f2b1c8a4e2b9d1f0a3ff")).toBe(false);
  });
});

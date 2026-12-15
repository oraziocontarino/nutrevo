/**
 * One request per pause, not one per keystroke — and no request at all for a query
 * the contract would not accept anyway.
 */
import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  renderHookWithStore,
  type RecordedRequest,
} from "../test/harness.js";
import { useProductSearch } from "./useProductSearch.js";

const emptyPage = { items: [], meta: { page: 1, pageSize: 20, total: 0 } };

function searches(calls: RecordedRequest[]): (string | null)[] {
  return calls
    .filter((call) => call.path === "/api/products")
    .map((call) => call.search.get("search"));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useProductSearch", () => {
  it("waits for the typing to stop, and asks once", async () => {
    const calls = installFetch(() => json(emptyPage));

    const { rerender } = renderHookWithStore(
      ({ query }: { query: string }) => useProductSearch(query),
      { initialProps: { query: "bu" } },
    );

    rerender({ query: "buo" });
    rerender({ query: "buona" });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(searches(calls)).toEqual([]);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(searches(calls)).toEqual(["buona"]);

    // And it stays one: the keystrokes before the pause cost nothing.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(searches(calls)).toEqual(["buona"]);
  });

  it("does not ask at all below the minimum length", async () => {
    const calls = installFetch(() => json(emptyPage));

    renderHookWithStore(() => useProductSearch("b"));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    expect(searches(calls)).toEqual([]);
  });

  it("does not ask for an empty query", async () => {
    const calls = installFetch(() => json(emptyPage));

    renderHookWithStore(() => useProductSearch("   "));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    expect(searches(calls)).toEqual([]);
  });
});

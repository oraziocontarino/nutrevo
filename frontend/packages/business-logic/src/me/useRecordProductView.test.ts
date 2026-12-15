/**
 * A history that fills with duplicates is the typical defect of this hook, and this is
 * where it is kept out: renders do not count, mounts do not count, a different product
 * does.
 */
import { waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import {
  resetRecordedProductViews,
  useRecordProductView,
} from "./useRecordProductView.js";

const FIRST = "6710f2b1c8a4e2b9d1f0a3c2";
const SECOND = "6710f2b1c8a4e2b9d1f0a3c3";

beforeEach(() => {
  resetRecordedProductViews();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function writes(
  calls: readonly { method: string; path: string }[],
): readonly { method: string; path: string }[] {
  return calls.filter(
    (call) => call.method === "POST" && call.path === "/api/me/history",
  );
}

describe("useRecordProductView", () => {
  it("writes once per product, whatever the renders in between", async () => {
    const calls = installFetch(() =>
      json({ id: "6710f2b1c8a4e2b9d1f0a3f1" }, 201),
    );

    const { rerender } = renderHookWithStore(
      ({ productId }: { productId: string }) => {
        useRecordProductView(productId, "search");
      },
      { initialProps: { productId: FIRST } },
    );

    await waitFor(() => {
      expect(writes(calls)).toHaveLength(1);
    });

    // Two more renders of the very same sheet: a theme change, a parent that
    // re-renders. Neither is a new visit.
    rerender({ productId: FIRST });
    rerender({ productId: FIRST });

    // A different product is a new visit.
    rerender({ productId: SECOND });

    await waitFor(() => {
      expect(writes(calls)).toHaveLength(2);
    });

    expect(calls[calls.length - 1]?.body).toEqual({
      productId: SECOND,
      source: "search",
    });
  });

  it("keeps quiet when the screen is mounted again on the same product", async () => {
    const calls = installFetch(() =>
      json({ id: "6710f2b1c8a4e2b9d1f0a3f1" }, 201),
    );

    const first = renderHookWithStore(() => {
      useRecordProductView(FIRST, "scan");
    });

    await waitFor(() => {
      expect(writes(calls)).toHaveLength(1);
    });
    expect(calls[0]?.body).toEqual({ productId: FIRST, source: "scan" });

    first.unmount();
    renderHookWithStore(() => {
      useRecordProductView(FIRST, "scan");
    });

    // Nothing to wait for but the absence of a second write: a microtask turn is
    // enough, the first one took only that.
    await Promise.resolve();
    expect(writes(calls)).toHaveLength(1);
  });

  it("asks for nothing while there is no product", async () => {
    const calls = installFetch(() => json({}, 200));

    renderHookWithStore(() => {
      useRecordProductView(undefined, "link");
    });

    await Promise.resolve();
    expect(writes(calls)).toHaveLength(0);
  });
});

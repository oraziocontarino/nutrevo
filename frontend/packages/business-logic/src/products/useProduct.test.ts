/**
 * The wrapper earns its place by what it refuses to ask for.
 */
import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import { useProduct } from "./useProduct.js";

const PRODUCT_ID = "6710f2b1c8a4e2b9d1f0a3c2";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useProduct", () => {
  it("reads the product from the cache", async () => {
    const calls = installFetch(() =>
      json({ id: PRODUCT_ID, name: "Crocchette al pollo" }),
    );

    const { result } = renderHookWithStore(() => useProduct(PRODUCT_ID));

    await waitFor(() => {
      expect(result.current.data?.id).toBe(PRODUCT_ID);
    });
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.path).toBe(`/api/products/${PRODUCT_ID}`);
  });

  it("asks nothing while there is no identifier", async () => {
    const calls = installFetch(() => json({}));

    const { result, rerender } = renderHookWithStore(
      ({ productId }: { productId: string | undefined }) =>
        useProduct(productId),
      { initialProps: { productId: undefined as string | undefined } },
    );

    expect(result.current.data).toBeUndefined();
    expect(calls).toHaveLength(0);

    // An empty string is not an identifier either: without the skip it would ask for
    // `/api/products/`, which is another endpoint entirely.
    rerender({ productId: "" });
    await Promise.resolve();
    expect(calls).toHaveLength(0);
  });
});

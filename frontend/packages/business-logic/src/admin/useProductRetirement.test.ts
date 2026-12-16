/**
 * The gate before the one gesture that cannot be taken back.
 *
 * Three things are checked, and each one is a way the two surfaces could drift
 * apart if the gate lived in a screen: asking does not withdraw, the reason
 * travels with the withdrawal, and a failure leaves the gate open so the
 * administrator can read what happened instead of finding the dialog gone.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { useProductRetirement } from "./useProductRetirement.js";

const PRODUCT_ID = "6710f2b1c8a4e2b9d1f0a3c2";
const A_REASON = "I dati vengono da una pagina che descrive un altro formato";

const aChange = {
  id: "6710f2b1c8a4e2b9d1f0a6c1",
  productId: PRODUCT_ID,
  action: "retired",
  actorId: "6710f2b1c8a4e2b9d1f0a5b9",
  reason: A_REASON,
  createdAt: "2026-03-15T11:00:00.000Z",
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useProductRetirement", () => {
  it("asks before it withdraws, and asking withdraws nothing", () => {
    const calls = installFetch(() => json(aChange));

    const { result } = renderHookWithStore(() =>
      useProductRetirement(PRODUCT_ID),
    );
    expect(result.current.isConfirming).toBe(false);

    act(() => {
      result.current.ask();
    });

    expect(result.current.isConfirming).toBe(true);
    // The gate is open and nothing has left: this is the whole point of it.
    expect(calls).toHaveLength(0);
    expect(result.current.isRetired).toBe(false);
  });

  it("closes the gate again without withdrawing anything", () => {
    const calls = installFetch(() => json(aChange));

    const { result } = renderHookWithStore(() =>
      useProductRetirement(PRODUCT_ID),
    );

    act(() => {
      result.current.ask();
    });
    act(() => {
      result.current.cancel();
    });

    expect(result.current.isConfirming).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it("sends the reason, keeps the trace and closes the gate", async () => {
    const calls = installFetch(() => json(aChange));
    const retired = vi.fn();

    const { result } = renderHookWithStore(() =>
      useProductRetirement(PRODUCT_ID, { onRetired: retired }),
    );

    act(() => {
      result.current.ask();
    });
    act(() => {
      result.current.retire(A_REASON);
    });

    await waitFor(() => {
      expect(result.current.isRetired).toBe(true);
    });

    expect(calls[0]?.path).toBe(`/api/admin/products/${PRODUCT_ID}/retire`);
    expect(calls[0]?.body).toEqual({ reason: A_REASON });
    expect(result.current.change?.reason).toBe(A_REASON);
    expect(result.current.isConfirming).toBe(false);
    expect(retired).toHaveBeenCalledTimes(1);
  });

  it("leaves the gate open when the withdrawal fails", async () => {
    installFetch(() => problem(404, "product_not_found"));

    const { result } = renderHookWithStore(() =>
      useProductRetirement(PRODUCT_ID),
    );

    act(() => {
      result.current.ask();
    });
    act(() => {
      result.current.retire(A_REASON);
    });

    await waitFor(() => {
      expect(result.current.isRetiring).toBe(false);
    });

    // Nothing was withdrawn, so nothing is said to have been: the dialog stays
    // where the administrator left it rather than closing on a lie.
    expect(result.current.isRetired).toBe(false);
    expect(result.current.isConfirming).toBe(true);
  });
});

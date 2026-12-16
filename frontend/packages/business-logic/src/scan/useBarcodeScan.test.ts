/**
 * The hook that never opens a camera: it is handed a code and decides what it is
 * worth. A misread is a state, not a request.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import { useBarcodeScan } from "./useBarcodeScan.js";

const LOOKUP_ID = "6710f2b1c8a4e2b9d1f0a3d1";
const BARCODE = "8012345678903";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useBarcodeScan", () => {
  it("starts the search for a code the contract accepts", async () => {
    const calls = installFetch(() =>
      json(
        { status: "not_found", lookupId: LOOKUP_ID, reason: "no_match" },
        201,
      ),
    );

    const { result } = renderHookWithStore(() => useBarcodeScan());

    expect(result.current.state).toEqual({ status: "idle" });

    await act(async () => {
      result.current.onDetected(BARCODE);
      await Promise.resolve();
    });

    expect(result.current.state).toEqual({
      status: "detected",
      barcode: BARCODE,
    });
    expect(calls[0]?.body).toEqual({ barcode: BARCODE });
    await waitFor(() => {
      expect(result.current.lookup.status).toBe("notFound");
    });
  });

  it("calls a misread a misread instead of sending it", async () => {
    const calls = installFetch(() => json({}, 201));

    const { result } = renderHookWithStore(() => useBarcodeScan());

    act(() => {
      result.current.onDetected("801");
    });

    expect(result.current.state).toEqual({
      status: "error",
      reason: "unreadable",
    });
    expect(calls).toHaveLength(0);
  });

  it("keeps an insecure context apart from a camera that failed", () => {
    installFetch(() => json({}, 201));

    const { result } = renderHookWithStore(() => useBarcodeScan());

    // http from a phone: there is no camera to fail. The reason must survive as its
    // own key, or the screen falls back to «la fotocamera non è disponibile», which
    // tells the reader nothing they can act on.
    act(() => {
      result.current.onFailed("insecure_context");
    });

    expect(result.current.state).toEqual({
      status: "error",
      reason: "insecure_context",
    });
  });

  it("keeps the refused permission apart from a failure", () => {
    installFetch(() => json({}, 201));

    const { result } = renderHookWithStore(() => useBarcodeScan());

    act(() => {
      result.current.onPermissionDenied();
    });
    expect(result.current.state).toEqual({ status: "permissionDenied" });

    act(() => {
      result.current.reset();
    });
    expect(result.current.state).toEqual({ status: "idle" });
    expect(result.current.lookup).toEqual({ status: "idle" });
  });
});

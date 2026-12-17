/**
 * The hook that never opens a camera: it is handed a code and decides what it is
 * worth. A misread is a state, not a request.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import { useBarcodeScan } from "./useBarcodeScan.js";

const LOOKUP_ID = "6710f2b1c8a4e2b9d1f0a3d1";
const BARCODE = "8012345678907";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useBarcodeScan", () => {
  it("searches by the words read off the pack, with no code at all", async () => {
    // The box whose code leads nowhere is the case this exists for, and there is
    // no barcode in that story: the reader framed the front and the text was
    // tidied into a brand and a name.
    const calls = installFetch(() =>
      json(
        { status: "not_found", lookupId: LOOKUP_ID, reason: "no_match" },
        201,
      ),
    );

    const { result } = renderHookWithStore(() => useBarcodeScan());

    await act(async () => {
      result.current.searchByName("Purina One Adult Chicken");
      await Promise.resolve();
    });

    expect(calls[0]?.body).toEqual({ query: "Purina One Adult Chicken" });
  });

  it("does not start a search for words that say nothing", async () => {
    const calls = installFetch(() => json({}, 201));
    const { result } = renderHookWithStore(() => useBarcodeScan());

    await act(async () => {
      result.current.searchByName("   ");
      await Promise.resolve();
    });

    expect(calls).toHaveLength(0);
  });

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

  it("calls a code whose check digit is wrong a misread, and sends nothing", () => {
    const calls = installFetch(() => json({}, 201));

    const { result } = renderHookWithStore(() => useBarcodeScan());

    // Thirteen digits, so the contract accepts the shape — but the last digit does not
    // match the others, which means the camera misread it. No request, no paid search.
    act(() => {
      result.current.onDetected("8014030007205");
    });

    expect(result.current.state).toEqual({
      status: "error",
      reason: "unreadable",
    });
    expect(calls).toHaveLength(0);
  });

  it("does not judge a code that is not a GTIN", async () => {
    const calls = installFetch(() =>
      json(
        { status: "not_found", lookupId: LOOKUP_ID, reason: "no_match" },
        201,
      ),
    );

    const { result } = renderHookWithStore(() => useBarcodeScan());

    // Eleven digits: no check digit to verify, so it goes to the server as it was read.
    await act(async () => {
      result.current.onDetected("12345678901");
      await Promise.resolve();
    });

    expect(calls[0]?.body).toEqual({ barcode: "12345678901" });
  });

  it("asks again by name keeping the code that was read", async () => {
    const calls = installFetch((call) =>
      call.body !== null &&
      typeof call.body === "object" &&
      "query" in call.body
        ? json({ status: "pending", lookupId: LOOKUP_ID }, 201)
        : json(
            {
              status: "not_found",
              lookupId: LOOKUP_ID,
              reason: "name_needed",
            },
            201,
          ),
    );

    const { result } = renderHookWithStore(() => useBarcodeScan());

    await act(async () => {
      result.current.onDetected(BARCODE);
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(result.current.lookup).toMatchObject({
        status: "notFound",
        reason: "name_needed",
      });
    });

    await act(async () => {
      result.current.retryWithName("Marca Crocchette Pollo");
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(calls).toHaveLength(2);
    });
    expect(calls[1]?.body).toEqual({
      barcode: BARCODE,
      query: "Marca Crocchette Pollo",
    });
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

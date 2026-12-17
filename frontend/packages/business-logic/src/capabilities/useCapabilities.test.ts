/**
 * What this installation can do, as the screens read it.
 *
 * The one promise that matters: until the answer is in, **nothing is on**. A screen
 * that draws a field because it has not heard back yet is the door that is seen and
 * does not open.
 */
import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { useCapabilities } from "./useCapabilities.js";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useCapabilities", () => {
  it("has everything off, and unknown, until the answer arrives", () => {
    installFetch(() => new Promise<Response>(() => undefined) as never);

    const { result } = renderHookWithStore(() => useCapabilities());

    expect(result.current.isKnown).toBe(false);
    expect(result.current.pageReading).toBe(false);
    expect(result.current.webSearch).toBe(false);
  });

  it("hands over what the server said, from the public route", async () => {
    const calls = installFetch(() =>
      json({ pageReading: true, webSearch: false, textRefinement: false }),
    );

    const { result } = renderHookWithStore(() => useCapabilities());
    await waitFor(() => {
      expect(result.current.isKnown).toBe(true);
    });

    expect(calls[0]?.path).toBe("/api/capabilities");
    expect(result.current.pageReading).toBe(true);
    expect(result.current.webSearch).toBe(false);
  });

  it("keeps everything off when the answer cannot be had", async () => {
    installFetch(() => problem(500, "internal_error"));

    const { result } = renderHookWithStore(() => useCapabilities());
    await waitFor(() => {
      expect(result.current.isKnown).toBe(false);
    });

    expect(result.current.pageReading).toBe(false);
  });
});

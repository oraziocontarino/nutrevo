/**
 * The usage counter of the panel: what the hook hands to both surfaces, and the one
 * thing it must never lose on the way — the provider's refusal.
 */
import { waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { installFetch, json, renderHookWithStore } from "../test/harness.js";
import { useAdminProviderUsage } from "./useAdminProviderUsage.js";

function usage(overrides: Record<string, unknown> = {}) {
  return {
    service: "search",
    provider: "exa",
    calls: 4,
    failedCalls: 1,
    declaredCostUsd: 0,
    estimatedCostUsd: 0.028,
    uncostedCalls: 0,
    averageCostUsd: 0.007,
    budgetUsd: 10,
    remainingUsd: 9.972,
    lastCallAt: "2026-12-16T08:00:00.000Z",
    exhaustion: null,
    ...overrides,
  };
}

function report(
  search: Record<string, unknown> = {},
  ai: Record<string, unknown> = {},
) {
  return {
    month: "2026-12",
    periodStart: "2026-12-01T00:00:00.000Z",
    periodEnd: "2027-01-01T00:00:00.000Z",
    ai: usage({
      service: "ai",
      provider: "http",
      declaredCostUsd: 0.4,
      estimatedCostUsd: 0,
      budgetUsd: null,
      remainingUsd: null,
      ...ai,
    }),
    search: usage(search),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useAdminProviderUsage", () => {
  it("hands over both services, the model first, and asks the admin route", async () => {
    const calls = installFetch(() => json(report()));

    const { result } = renderHookWithStore(() => useAdminProviderUsage());
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(calls[0]?.path).toBe("/api/admin/usage");
    expect(result.current.month).toBe("2026-12");
    expect(result.current.services.map((entry) => entry.service)).toEqual([
      "ai",
      "search",
    ]);
  });

  it("keeps the declared and the estimated cost apart, as the server gave them", async () => {
    installFetch(() => json(report()));

    const { result } = renderHookWithStore(() => useAdminProviderUsage());
    await waitFor(() => {
      expect(result.current.services).toHaveLength(2);
    });

    const [ai, search] = result.current.services;
    expect(ai).toMatchObject({ declaredCostUsd: 0.4, estimatedCostUsd: 0 });
    expect(search).toMatchObject({
      declaredCostUsd: 0,
      estimatedCostUsd: 0.028,
    });
  });

  it("knows whether a budget exists, so the screen never prints a remainder of nothing", async () => {
    installFetch(() => json(report()));

    const { result } = renderHookWithStore(() => useAdminProviderUsage());
    await waitFor(() => {
      expect(result.current.services).toHaveLength(2);
    });

    const [ai, search] = result.current.services;
    expect(ai?.hasBudget).toBe(false);
    expect(search?.hasBudget).toBe(true);
  });

  it("raises an alert for a refusal, and for nothing else", async () => {
    installFetch(() =>
      json(
        report({
          exhaustion: {
            kind: "exhausted",
            httpStatus: 402,
            at: "2026-12-16T08:00:00.000Z",
          },
        }),
      ),
    );

    const { result } = renderHookWithStore(() => useAdminProviderUsage());
    await waitFor(() => {
      expect(result.current.alerts).toHaveLength(1);
    });

    expect(result.current.alerts[0]).toEqual({
      service: "search",
      kind: "exhausted",
      httpStatus: 402,
      at: "2026-12-16T08:00:00.000Z",
    });
  });

  it("has no alert when nobody refused us", async () => {
    installFetch(() => json(report()));

    const { result } = renderHookWithStore(() => useAdminProviderUsage());
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.alerts).toEqual([]);
  });
});

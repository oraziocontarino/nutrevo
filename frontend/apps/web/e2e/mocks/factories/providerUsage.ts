/**
 * The counter of what the outside services cost us, valid by default against
 * `ProviderUsageReportSchema`.
 *
 * The default is a quiet month: a few calls on each service, a budget on the search
 * and none on the model, and **no refusal** — the refusal is what a test asks for.
 */
import type { ProviderUsage, ProviderUsageReport } from "@nutrevo/contracts";

export function aModelUsage(
  overrides: Partial<ProviderUsage> = {},
): ProviderUsage {
  return {
    service: "ai",
    provider: "http",
    calls: 12,
    failedCalls: 1,
    declaredCostUsd: 0.36,
    estimatedCostUsd: 0,
    uncostedCalls: 0,
    averageCostUsd: 0.03,
    budgetUsd: null,
    remainingUsd: null,
    lastCallAt: "2026-12-16T08:00:00.000Z",
    exhaustion: null,
    ...overrides,
  };
}

export function aSearchUsage(
  overrides: Partial<ProviderUsage> = {},
): ProviderUsage {
  return {
    service: "search",
    provider: "exa",
    calls: 40,
    failedCalls: 2,
    declaredCostUsd: 0,
    estimatedCostUsd: 0.28,
    uncostedCalls: 0,
    averageCostUsd: 0.007,
    budgetUsd: 10,
    remainingUsd: 9.72,
    lastCallAt: "2026-12-16T09:30:00.000Z",
    exhaustion: null,
    ...overrides,
  };
}

export function aProviderUsageReport(
  overrides: Partial<ProviderUsageReport> = {},
): ProviderUsageReport {
  return {
    month: "2026-12",
    periodStart: "2026-12-01T00:00:00.000Z",
    periodEnd: "2027-01-01T00:00:00.000Z",
    ai: aModelUsage(),
    search: aSearchUsage(),
    ...overrides,
  };
}

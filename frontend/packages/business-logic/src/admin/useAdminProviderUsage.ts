/**
 * The counter of the panel: what the two outside services have cost us this month.
 *
 * **Our own bookkeeping, never the provider's balance** — see `ProviderUsageReport` in
 * the contract. This hook decides nothing about money (the server adds, the server
 * subtracts, the server never goes below zero); what it decides is what a screen is
 * allowed to forget, which is nothing:
 *
 *  - **the refusal is a list of its own** (`alerts`). A screen that mounts it above
 *    its tabs shows the provider having stopped answering even when the administrator
 *    never opens the tab with the figures, and an alert is a value you cannot leave
 *    out by forgetting to read one field of a service;
 *  - **declared and estimated stay two numbers.** There is no total here on purpose:
 *    a sum of what the provider said and what we guessed is not a figure anybody can
 *    decide with;
 *  - **`hasBudget`** is what lets a screen print «resta» only when there is a budget to
 *    be left of. Without it the server answers `null` and no percentage is invented.
 *
 * The answer is read again every minute while the panel is open and every time it is
 * opened: «keeping an eye on it» is not looking at last Tuesday's cache.
 */
import { useGetProviderUsageQuery } from "@nutrevo/api-client";
import type {
  ProviderUsage,
  UsageExhaustion,
  UsageService,
} from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

/** How often the open panel asks again, in milliseconds. */
export const USAGE_POLLING_MS = 60_000;

/** One service of the counter, as a screen draws it. */
export interface ProviderUsageView extends ProviderUsage {
  /** Whether a budget is configured, and so whether a remainder means anything. */
  hasBudget: boolean;
}

/** The provider's refusal, with the service it came from. */
export interface UsageAlert extends UsageExhaustion {
  service: UsageService;
}

export interface AdminProviderUsage {
  /** `YYYY-MM`, the month counted. */
  month: string | undefined;
  /** The model first, then the search. Empty until the first answer. */
  services: ProviderUsageView[];
  /** Every refusal that still stands. Empty when nobody has refused us. */
  alerts: UsageAlert[];
  isLoading: boolean;
  error: QueryError | undefined;
}

export function useAdminProviderUsage(): AdminProviderUsage {
  const { data, isLoading, error } = useGetProviderUsageQuery(undefined, {
    pollingInterval: USAGE_POLLING_MS,
    refetchOnMountOrArgChange: true,
  });

  if (data === undefined) {
    return { month: undefined, services: [], alerts: [], isLoading, error };
  }

  const services = [data.ai, data.search].map(
    (usage): ProviderUsageView => ({
      ...usage,
      hasBudget: usage.budgetUsd !== null,
    }),
  );

  const alerts = services.flatMap((usage): UsageAlert[] =>
    usage.exhaustion === null
      ? []
      : [{ service: usage.service, ...usage.exhaustion }],
  );

  return { month: data.month, services, alerts, isLoading, error };
}

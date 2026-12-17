/**
 * The counter of the panel: what the two outside services have cost **us** in the
 * calendar month in progress.
 *
 * It reads our own ledgers (`nv_ai_calls`, `nv_search_calls`) and nothing else. No
 * provider publishes a balance we can ask for, so nothing here pretends to be one:
 * the figures start from zero when the database is cleaned, and the contract says so.
 *
 * Three decisions live in this file and nowhere else, so that web and phone, which
 * only draw what they are given, cannot disagree about them:
 *
 *  - **the month** is the calendar month in UTC, `[first of the month, first of the
 *    next)` — Exa's credit resets on the first;
 *  - **declared and estimated** are two sums and are never added to each other;
 *  - **the exhaustion signal** is the newest refusal that no later success has
 *    answered. For Exa a `402` is the provider saying the credit is over. For the
 *    model we do not know its code, so `402` and `429` are only *refused*: the status
 *    travels to the panel as it came, and nothing more is claimed.
 */
import type {
  ProviderUsage,
  ProviderUsageReport,
  UsageExhaustion,
  UsageService,
} from "@nutrevo/contracts";
import type { AppConfig } from "../config.js";
import type {
  CallLedger,
  CallSummary,
  Repositories,
} from "../repositories/index.js";

/** The providers whose calls are spend. `fake`, `none` and `duckduckgo` cost nothing. */
const PAID_PROVIDERS: Readonly<Record<UsageService, readonly string[]>> = {
  ai: ["http"],
  search: ["exa"],
};

/**
 * What a refusal has to be, to count as the provider stopping.
 *
 * Exa: `402` (`NO_MORE_CREDITS`) is a fact; `429` is a rate limit and passes.
 * The model: we do not know which status its quota answers with, so both the
 * payment one and the rate one are shown, as a refusal and not as an exhaustion.
 */
const REFUSALS: Readonly<
  Record<
    UsageService,
    {
      readonly kind: UsageExhaustion["kind"];
      readonly statuses: readonly number[];
    }
  >
> = {
  ai: { kind: "refused", statuses: [402, 429] },
  search: { kind: "exhausted", statuses: [402] },
};

/** The calendar month a clock reading falls in, in UTC. */
export interface MonthWindow {
  /** `YYYY-MM`. */
  readonly month: string;
  /** The first instant of the month, inclusive. */
  readonly from: Date;
  /** The first instant of the next month, exclusive. */
  readonly to: Date;
}

/** The month of this instant, in UTC. */
export function monthWindowOf(now: Date): MonthWindow {
  const year = now.getUTCFullYear();
  const monthIndex = now.getUTCMonth();

  return {
    month: `${String(year)}-${String(monthIndex + 1).padStart(2, "0")}`,
    from: new Date(Date.UTC(year, monthIndex, 1)),
    to: new Date(Date.UTC(year, monthIndex + 1, 1)),
  };
}

/** Rounds away the dust of floating point: the sums are of cents and fractions of one. */
function money(value: number): number {
  return Math.round(value * 1e9) / 1e9;
}

/** What the service needs. */
export interface UsageServiceOptions {
  readonly repositories: Repositories;
  readonly config: AppConfig;
  /** The clock, so a test can stand on the last millisecond of a month. */
  readonly clock?: () => Date;
}

/** What the routes call. */
export interface UsageReader {
  report(): Promise<ProviderUsageReport>;
}

/** Builds the counter. */
export function createUsageService(options: UsageServiceOptions): UsageReader {
  const { repositories, config } = options;
  const clock = options.clock ?? (() => new Date());

  async function usageOf(
    service: UsageService,
    // `CallLedger` is generic in its operation; the summary does not depend on it.
    ledger: Pick<CallLedger<string>, "summarize" | "openRefusal">,
    budgetUsd: number | undefined,
    window: MonthWindow,
  ): Promise<ProviderUsage> {
    const providers = PAID_PROVIDERS[service];
    const refusal = REFUSALS[service];

    const [summary, open]: [
      CallSummary,
      Awaited<ReturnType<typeof ledger.openRefusal>>,
    ] = await Promise.all([
      ledger.summarize(providers, window),
      ledger.openRefusal(providers, refusal.statuses),
    ]);

    const declaredCostUsd = money(summary.declaredCostUsd);
    const estimatedCostUsd = money(summary.estimatedCostUsd);
    const spent = declaredCostUsd + estimatedCostUsd;

    return {
      service,
      provider: providers[0] ?? service,
      calls: summary.calls,
      failedCalls: summary.failedCalls,
      declaredCostUsd,
      estimatedCostUsd,
      uncostedCalls: summary.calls - summary.costedCalls,
      averageCostUsd:
        summary.costedCalls === 0 ? null : money(spent / summary.costedCalls),
      budgetUsd: budgetUsd ?? null,
      remainingUsd:
        budgetUsd === undefined ? null : money(Math.max(0, budgetUsd - spent)),
      lastCallAt: summary.lastCallAt?.toISOString() ?? null,
      exhaustion:
        open === null
          ? null
          : {
              kind: refusal.kind,
              httpStatus: open.httpStatus,
              at: open.at.toISOString(),
            },
    };
  }

  return {
    async report() {
      const window = monthWindowOf(clock());

      const [ai, search] = await Promise.all([
        usageOf("ai", repositories.aiCalls, config.ai.monthlyBudgetUsd, window),
        usageOf(
          "search",
          repositories.searchCalls,
          config.search.monthlyBudgetUsd,
          window,
        ),
      ]);

      return {
        month: window.month,
        periodStart: window.from.toISOString(),
        periodEnd: window.to.toISOString(),
        ai,
        search,
      };
    },
  };
}

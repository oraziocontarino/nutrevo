/**
 * What the outside services have cost **us**, month by month — the panel's counter.
 *
 * **It is our bookkeeping, not the provider's balance, and the contract says so in the
 * shape.** Neither Cerebras nor Exa publishes an endpoint that answers «how much is
 * left»; what we can count is what we spent, from the ledgers we write ourselves
 * (`nv_ai_calls`, `nv_search_calls`). Every number below is therefore a sum of **our
 * own rows** — which is why it starts from zero if the database is wiped, and why a
 * balance that looks like the provider's would be a lie.
 *
 * **Two costs, never one.** `declaredCostUsd` is what the provider put in its own
 * answer; `estimatedCostUsd` is what we worked out from a tariff of the configuration.
 * They are two fields because they are two kinds of knowledge, and a sum of a fact and
 * a guess cannot be used to decide anything.
 *
 * **The exhaustion signal is the one number here that is a fact and not a count.**
 * When the provider answers that the credit is over, that is what it said, with the
 * status it said it in; the panel must show it above every figure, because a counter
 * that says «8 of 10 dollars» while the provider has already stopped answering is worse
 * than no counter.
 */
import { IsoDateTimeSchema, z } from "./common.js";

/** Which of the two outside services a figure is about. */
export const UsageServiceSchema = z
  .enum(["ai", "search"])
  .openapi("UsageService", {
    description:
      "`ai` is the language model, `search` is the web search. Both are paid per call",
    example: "ai",
  });

export type UsageService = z.infer<typeof UsageServiceSchema>;

/** What kind of refusal the provider gave. */
export const UsageExhaustionKindSchema = z
  .enum(["exhausted", "refused"])
  .openapi("UsageExhaustionKind", {
    description:
      "`exhausted`: the provider said the credit is over (Exa answers 402). `refused`: the provider turned us away for a quota or a payment, and we do not know which — the status is the only thing it told us",
    example: "exhausted",
  });

export type UsageExhaustionKind = z.infer<typeof UsageExhaustionKindSchema>;

/** The provider is refusing us, and nothing has gone through since. */
export const UsageExhaustionSchema = z
  .object({
    kind: UsageExhaustionKindSchema,
    httpStatus: z.number().int().openapi({
      description: "The status the provider answered, as it answered it",
      example: 402,
    }),
    at: IsoDateTimeSchema.openapi({
      description: "When the provider refused the last call",
    }),
  })
  .openapi("UsageExhaustion", {
    description:
      "Present only while the **newest** refusal has no successful call after it: the first call that goes through clears it",
  });

export type UsageExhaustion = z.infer<typeof UsageExhaustionSchema>;

/** One service, over the calendar month in progress. */
export const ProviderUsageSchema = z
  .object({
    service: UsageServiceSchema,
    provider: z.string().min(1).openapi({
      description:
        "How our ledger names the provider (`http` for the model, `exa` for the search). Never a key",
      example: "exa",
    }),
    calls: z.number().int().min(0).openapi({
      description: "Every call of the month, successful or not",
    }),
    failedCalls: z.number().int().min(0).openapi({
      description:
        "The calls that did not end well: a refusal, a bad answer, a timeout",
    }),
    declaredCostUsd: z.number().min(0).openapi({
      description:
        "The sum of the costs the **provider declared** in its own answers",
    }),
    estimatedCostUsd: z.number().min(0).openapi({
      description:
        "The sum of the costs **we estimated** from a tariff of the configuration. Never added to the line above",
    }),
    uncostedCalls: z.number().int().min(0).openapi({
      description:
        "The calls with no cost of either kind: the provider declared none and no tariff is configured. They are in `calls` and in no sum",
    }),
    averageCostUsd: z.number().min(0).nullable().openapi({
      description:
        "Declared plus estimated, divided by the calls that carry a cost; `null` when none does",
    }),
    budgetUsd: z.number().positive().nullable().openapi({
      description:
        "What the configuration allows for the month; `null` when nobody configured one",
    }),
    remainingUsd: z.number().min(0).nullable().openapi({
      description:
        "`budgetUsd` minus the two costs, never below zero; `null` when there is no budget — a percentage is never invented",
    }),
    lastCallAt: IsoDateTimeSchema.nullable().openapi({
      description: "When the newest call of the month was made",
    }),
    exhaustion: UsageExhaustionSchema.nullable().openapi({
      description: "The provider's refusal, while it still stands",
    }),
  })
  .openapi("ProviderUsage");

export type ProviderUsage = z.infer<typeof ProviderUsageSchema>;

/** The whole counter. */
export const ProviderUsageReportSchema = z
  .object({
    month: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .openapi({
        description: "The calendar month counted, in UTC",
        example: "2026-12",
      }),
    periodStart: IsoDateTimeSchema.openapi({
      description: "The first instant of the month, inclusive",
    }),
    periodEnd: IsoDateTimeSchema.openapi({
      description: "The first instant of the next month, exclusive",
    }),
    ai: ProviderUsageSchema,
    search: ProviderUsageSchema,
  })
  .openapi("ProviderUsageReport", {
    description:
      "Our own ledger, month in progress. **Not the provider's balance**: it starts from zero when the database is cleaned",
  });

export type ProviderUsageReport = z.infer<typeof ProviderUsageReportSchema>;

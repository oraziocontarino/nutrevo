/**
 * The counter: our own bookkeeping of the month, and the signal that the provider has
 * stopped answering.
 *
 * Three things are proved here because they are the three ways a counter lies: it
 * counts the wrong month, it adds a fact to a guess, and it keeps saying «8 of 10
 * dollars» while the provider has already refused us.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ProviderUsageReportSchema } from "@nutrevo/contracts";
import { parseConfig } from "../config.js";
import {
  createRepositories,
  type NewAiCall,
  type NewSearchCall,
  type Repositories,
} from "../repositories/index.js";
import { startTestMongo, type TestMongo } from "../test/mongo.js";
import { createUsageService, monthWindowOf } from "./usageService.js";

function configOf(extra: NodeJS.ProcessEnv = {}) {
  return parseConfig({
    NODE_ENV: "test",
    NUTREVO_MONGO_URI: "mongodb://127.0.0.1:27017/db_nutrevo_unused",
    ...extra,
  });
}

let mongo: TestMongo;
let repositories: Repositories;

beforeAll(async () => {
  mongo = await startTestMongo();
  repositories = createRepositories(mongo.db);
});

afterAll(async () => {
  await mongo.stop();
});

beforeEach(async () => {
  await mongo.clear();
});

const DECEMBER = new Date("2026-12-17T10:00:00.000Z");

function search(extra: Partial<NewSearchCall> = {}): NewSearchCall {
  return {
    provider: "exa",
    model: "auto",
    operation: "search",
    durationMs: 120,
    outcome: "ok",
    estimatedCostUsd: 0.5,
    ...extra,
  };
}

/** A search with no cost of either kind: no tariff was configured when it was made. */
function uncostedSearch(): NewSearchCall {
  return {
    provider: "exa",
    model: "auto",
    operation: "search",
    durationMs: 120,
    outcome: "ok",
  };
}

/** A refusal of the model: nothing was declared, because nothing was done. */
function refusedAi(httpStatus: number): NewAiCall {
  return {
    provider: "http",
    model: "a-model",
    operation: "extractRecipe",
    durationMs: 800,
    outcome: "unavailable",
    httpStatus,
  };
}

function ai(extra: Partial<NewAiCall> = {}): NewAiCall {
  return {
    provider: "http",
    model: "a-model",
    operation: "extractRecipe",
    durationMs: 800,
    outcome: "ok",
    costUsd: 0.25,
    ...extra,
  };
}

function usageAt(now: Date, env: NodeJS.ProcessEnv = {}) {
  return createUsageService({
    repositories,
    config: configOf(env),
    clock: () => now,
  }).report();
}

describe("monthWindowOf", () => {
  it("is the calendar month in UTC, closed on the left and open on the right", () => {
    const window = monthWindowOf(new Date("2026-12-17T10:00:00.000Z"));

    expect(window.month).toBe("2026-12");
    expect(window.from.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(window.to.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("belongs to the new month from its first millisecond", () => {
    expect(monthWindowOf(new Date("2026-12-31T23:59:59.999Z")).month).toBe(
      "2026-12",
    );
    expect(monthWindowOf(new Date("2027-01-01T00:00:00.000Z")).month).toBe(
      "2027-01",
    );
  });
});

describe("the month that is counted", () => {
  it("counts the month in progress and not the one before, to the millisecond", async () => {
    const { searchCalls } = repositories;
    await searchCalls.insert(search(), new Date("2026-11-30T23:59:59.999Z"));
    await searchCalls.insert(search(), new Date("2026-12-01T00:00:00.000Z"));
    await searchCalls.insert(search(), new Date("2026-12-31T23:59:59.999Z"));
    await searchCalls.insert(search(), new Date("2027-01-01T00:00:00.000Z"));

    const december = await usageAt(DECEMBER);
    expect(december.month).toBe("2026-12");
    expect(december.search.calls).toBe(2);
    expect(december.search.estimatedCostUsd).toBe(1);

    // The clock turns over at midnight UTC and the counter starts again from the
    // calls of the new month: the first of the month is when Exa's credit resets.
    const january = await usageAt(new Date("2027-01-01T00:00:00.000Z"));
    expect(january.search.calls).toBe(1);
    expect(january.periodStart).toBe("2027-01-01T00:00:00.000Z");
    expect(january.periodEnd).toBe("2027-02-01T00:00:00.000Z");
  });

  it("counts only the providers that are paid: the fake and the none are not spend", async () => {
    await repositories.aiCalls.insert(ai({ provider: "fake" }), DECEMBER);
    await repositories.aiCalls.insert(ai({ provider: "none" }), DECEMBER);
    await repositories.aiCalls.insert(ai(), DECEMBER);
    await repositories.searchCalls.insert(
      search({ provider: "duckduckgo" }),
      DECEMBER,
    );

    const report = await usageAt(DECEMBER);
    expect(report.ai.calls).toBe(1);
    expect(report.search.calls).toBe(0);
  });

  it("is a valid answer of the contract when the ledgers are empty", async () => {
    const report = await usageAt(DECEMBER);

    expect(ProviderUsageReportSchema.parse(report)).toEqual(report);
    expect(report.ai).toMatchObject({
      calls: 0,
      failedCalls: 0,
      averageCostUsd: null,
      lastCallAt: null,
      exhaustion: null,
      budgetUsd: null,
      remainingUsd: null,
    });
  });
});

describe("declared and estimated", () => {
  it("keeps them in two numbers and never adds them to each other", async () => {
    await repositories.aiCalls.insert(ai({ costUsd: 0.25 }), DECEMBER);
    await repositories.aiCalls.insert(ai({ costUsd: 0.75 }), DECEMBER);
    await repositories.searchCalls.insert(
      search({ estimatedCostUsd: 0.007 }),
      DECEMBER,
    );

    const report = await usageAt(DECEMBER);

    expect(report.ai.declaredCostUsd).toBe(1);
    expect(report.ai.estimatedCostUsd).toBe(0);
    expect(report.search.declaredCostUsd).toBe(0);
    expect(report.search.estimatedCostUsd).toBeCloseTo(0.007);
  });

  it("says how many calls carry no cost at all, instead of counting them as free", async () => {
    await repositories.searchCalls.insert(search(), DECEMBER);
    await repositories.searchCalls.insert(uncostedSearch(), DECEMBER);

    const { search: usage } = await usageAt(DECEMBER);

    expect(usage.calls).toBe(2);
    expect(usage.uncostedCalls).toBe(1);
    // Divided by the one call that has a cost, not by two: an average that counts
    // the unknown as zero is lower than the truth.
    expect(usage.averageCostUsd).toBe(0.5);
  });

  it("counts the calls that went wrong, and still counts what they cost", async () => {
    await repositories.searchCalls.insert(search(), DECEMBER);
    await repositories.searchCalls.insert(
      search({ outcome: "unavailable", httpStatus: 500 }),
      DECEMBER,
    );

    const { search: usage } = await usageAt(DECEMBER);
    expect(usage.calls).toBe(2);
    expect(usage.failedCalls).toBe(1);
    expect(usage.estimatedCostUsd).toBe(1);
  });
});

describe("the budget", () => {
  it("says what is left when there is one", async () => {
    await repositories.searchCalls.insert(
      search({ estimatedCostUsd: 2.5 }),
      DECEMBER,
    );

    const { search: usage } = await usageAt(DECEMBER, {
      NUTREVO_SEARCH_MONTHLY_BUDGET_USD: "10",
    });

    expect(usage.budgetUsd).toBe(10);
    expect(usage.remainingUsd).toBe(7.5);
  });

  it("never goes below zero", async () => {
    await repositories.searchCalls.insert(
      search({ estimatedCostUsd: 12 }),
      DECEMBER,
    );

    const { search: usage } = await usageAt(DECEMBER, {
      NUTREVO_SEARCH_MONTHLY_BUDGET_USD: "10",
    });
    expect(usage.remainingUsd).toBe(0);
  });

  it("invents nothing without one: the spend, and no remainder", async () => {
    await repositories.searchCalls.insert(search(), DECEMBER);

    const { search: usage } = await usageAt(DECEMBER);
    expect(usage.budgetUsd).toBeNull();
    expect(usage.remainingUsd).toBeNull();
  });
});

describe("the exhaustion signal", () => {
  it("shows the 402 of Exa as a fact, with the status and the time", async () => {
    await repositories.searchCalls.insert(
      search({ outcome: "unavailable", httpStatus: 402 }),
      new Date("2026-12-16T08:00:00.000Z"),
    );

    const { search: usage } = await usageAt(DECEMBER);

    expect(usage.exhaustion).toEqual({
      kind: "exhausted",
      httpStatus: 402,
      at: "2026-12-16T08:00:00.000Z",
    });
  });

  it("clears the moment a later call goes through", async () => {
    await repositories.searchCalls.insert(
      search({ outcome: "unavailable", httpStatus: 402 }),
      new Date("2026-12-16T08:00:00.000Z"),
    );
    await repositories.searchCalls.insert(
      search(),
      new Date("2026-12-16T09:00:00.000Z"),
    );

    expect((await usageAt(DECEMBER)).search.exhaustion).toBeNull();
  });

  it("is not cleared by a success that came BEFORE the refusal", async () => {
    await repositories.searchCalls.insert(
      search(),
      new Date("2026-12-16T07:00:00.000Z"),
    );
    await repositories.searchCalls.insert(
      search({ outcome: "unavailable", httpStatus: 402 }),
      new Date("2026-12-16T08:00:00.000Z"),
    );

    expect((await usageAt(DECEMBER)).search.exhaustion).not.toBeNull();
  });

  it("does not take a rate limit or an outage of Exa for the end of the credit", async () => {
    await repositories.searchCalls.insert(
      search({ outcome: "unavailable", httpStatus: 429 }),
      DECEMBER,
    );
    await repositories.searchCalls.insert(
      search({ outcome: "unavailable", httpStatus: 503 }),
      DECEMBER,
    );

    expect((await usageAt(DECEMBER)).search.exhaustion).toBeNull();
  });

  it("tells the model's refusal apart without inventing its code: it keeps the status", async () => {
    await repositories.aiCalls.insert(
      refusedAi(429),
      new Date("2026-12-16T08:00:00.000Z"),
    );

    const { ai: usage } = await usageAt(DECEMBER);

    // «Refused», not «exhausted»: Cerebras answers 429 for a rate limit and for a
    // quota alike, and the status is the only thing it told us.
    expect(usage.exhaustion).toEqual({
      kind: "refused",
      httpStatus: 429,
      at: "2026-12-16T08:00:00.000Z",
    });
  });

  it("is shown even when the refusal came in the month before and nothing has called since", async () => {
    await repositories.searchCalls.insert(
      search({ outcome: "unavailable", httpStatus: 402 }),
      new Date("2026-11-30T22:00:00.000Z"),
    );

    const report = await usageAt(DECEMBER);
    expect(report.search.calls).toBe(0);
    expect(report.search.exhaustion?.at).toBe("2026-11-30T22:00:00.000Z");
  });
});

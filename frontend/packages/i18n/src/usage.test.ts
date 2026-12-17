/**
 * How the counter says its numbers: dollars small enough to need four decimals, a
 * month spelled out, and the one sentence that tells the reader the figure is ours.
 */
import { describe, expect, it } from "vitest";
import { it as words } from "./it.js";
import { formatUsd, usageMonthLabel } from "./numbers.js";

describe("formatUsd", () => {
  it("keeps the fraction of a cent a search costs, which two decimals would erase", () => {
    expect(formatUsd(0.007)).toContain("0,007");
  });

  it("keeps two decimals on an amount a person budgets in", () => {
    expect(formatUsd(10)).toBe("10,00 USD");
    expect(formatUsd(7.5)).toBe("7,50 USD");
  });

  it("says zero as zero", () => {
    expect(formatUsd(0)).toBe("0,00 USD");
  });
});

describe("usageMonthLabel", () => {
  it("spells the month in Italian, whatever the time zone of the reader", () => {
    expect(usageMonthLabel("2026-12")).toBe("dicembre 2026");
    expect(usageMonthLabel("2027-01")).toBe("gennaio 2027");
  });
});

describe("the sentence that qualifies the number", () => {
  const { disclaimer } = words.adminUsage;

  it("says the count is ours and not the provider's balance", () => {
    expect(disclaimer).toMatch(/non è il saldo/i);
    expect(disclaimer).toMatch(/nostr/i);
  });

  it("says it starts again from zero if the database is cleaned", () => {
    expect(disclaimer).toMatch(/zero/);
    expect(disclaimer).toMatch(/database/);
  });

  it("sends the reader to the provider for the real balance", () => {
    expect(disclaimer).toContain("Exa");
    expect(disclaimer).toContain("Cerebras");
  });
});

describe("the refusal", () => {
  it("says the credit is over only when the provider said so", () => {
    const { exhaustedTitle, refusedTitle } = words.adminUsage;

    expect(exhaustedTitle("search")).toMatch(/credito/);
    // A refusal whose cause we do not know must not claim the credit is over.
    expect(refusedTitle("ai")).not.toMatch(/finito|esaurit/i);
  });
});

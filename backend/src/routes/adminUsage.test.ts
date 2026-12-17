/**
 * `GET /api/admin/usage`: the counter is the administrator's, and nobody else's.
 *
 * A figure of how much we spend per month and whether the search has run out of
 * credit is not public information: the first test is the guard, and it checks the
 * body as well as the status, because a `403` that still carried the numbers would
 * be no guard at all.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ProviderUsageReportSchema } from "@nutrevo/contracts";
import { signIn } from "../test/auth.js";
import { startTestApp, testConfig, type TestApp } from "../test/app.js";

let harness: TestApp;

beforeAll(async () => {
  harness = await startTestApp({
    config: testConfig({ NUTREVO_SEARCH_MONTHLY_BUDGET_USD: "10" }),
  });
});

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
});

describe("GET /api/admin/usage", () => {
  it("shows nothing to a person who is not an administrator", async () => {
    await harness.app.repositories.searchCalls.insert({
      provider: "exa",
      model: "auto",
      operation: "search",
      durationMs: 10,
      outcome: "ok",
      estimatedCostUsd: 3,
    });
    const user = await signIn(harness.app, { email: "user@example.com" });

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/admin/usage",
      headers: user.headers,
    });

    expect(response.statusCode).toBe(403);
    expect(response.body).not.toContain("estimatedCostUsd");
    expect(response.body).not.toContain("budgetUsd");
  });

  it("asks a guest to sign in", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/admin/usage",
    });

    expect(response.statusCode).toBe(401);
  });

  it("answers an administrator with the counter of the month, in the contract's shape", async () => {
    await harness.app.repositories.searchCalls.insert({
      provider: "exa",
      model: "auto",
      operation: "search",
      durationMs: 10,
      outcome: "ok",
      estimatedCostUsd: 3,
    });
    const admin = await signIn(harness.app, {
      email: "admin@example.com",
      role: "admin",
    });

    const response = await harness.app.inject({
      method: "GET",
      url: "/api/admin/usage",
      headers: admin.headers,
    });

    expect(response.statusCode).toBe(200);
    const report = ProviderUsageReportSchema.parse(response.json());
    expect(report.search).toMatchObject({
      calls: 1,
      estimatedCostUsd: 3,
      declaredCostUsd: 0,
      budgetUsd: 10,
      remainingUsd: 7,
    });
    expect(report.ai.budgetUsd).toBeNull();
  });

  it("never carries a key, even when the providers are configured with one", async () => {
    const withKeys = await startTestApp({
      config: testConfig({
        NUTREVO_AI_PROVIDER: "http",
        NUTREVO_AI_BASE_URL: "https://api.example.invalid/v1",
        NUTREVO_AI_MODEL: "a-model",
        NUTREVO_AI_API_KEY: "secret-ai-key-123",
        NUTREVO_SEARCH_PROVIDER: "exa",
        NUTREVO_SEARCH_API_KEY: "secret-exa-key-456",
      }),
    });

    try {
      const admin = await signIn(withKeys.app, {
        email: "admin@example.com",
        role: "admin",
      });
      const response = await withKeys.app.inject({
        method: "GET",
        url: "/api/admin/usage",
        headers: admin.headers,
      });

      expect(response.statusCode).toBe(200);
      expect(response.body).not.toContain("secret-ai-key-123");
      expect(response.body).not.toContain("secret-exa-key-456");
    } finally {
      await withKeys.stop();
    }
  }, 30_000);
});

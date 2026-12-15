import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HealthSchema } from "@nutrevo/contracts";
import { DOCUMENTATION_PATH } from "../app.js";
import { startTestApp, type TestApp } from "../test/app.js";

let harness: TestApp;

beforeAll(async () => {
  harness = await startTestApp();
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

describe("getHealth", () => {
  it("answers without a token, because nginx has none", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: "/api/health",
    });

    expect(response.statusCode).toBe(200);
    const health = HealthSchema.parse(response.json());
    expect(health.status).toBe("ok");
    expect(health.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});

describe("the openapi document", () => {
  it("serves the very document the frontend generates its client from", async () => {
    const response = await harness.app.inject({
      method: "GET",
      url: DOCUMENTATION_PATH,
    });

    expect(response.statusCode).toBe(200);
    const document: unknown = response.json();
    expect(document).toHaveProperty("openapi");
    expect(document).toHaveProperty("paths./api/products");
  });
});

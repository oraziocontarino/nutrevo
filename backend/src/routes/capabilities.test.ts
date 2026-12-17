/**
 * `getCapabilities`: what this installation can do, as booleans and nothing else.
 *
 * Open on purpose, and bare on purpose: a screen decides what to draw from it, so it
 * must not need a session; and whoever reads it learns *what* the interface may offer,
 * never *with what* (no provider, no model, no hint of a key).
 */
import { afterAll, describe, expect, it } from "vitest";
import { CapabilitiesSchema } from "@nutrevo/contracts";
import { startTestApp, testConfig, type TestApp } from "../test/app.js";

const started: TestApp[] = [];

afterAll(async () => {
  for (const harness of started) {
    await harness.stop();
  }
});

async function capabilitiesWith(env: NodeJS.ProcessEnv) {
  const harness = await startTestApp({ config: testConfig(env) });
  started.push(harness);
  const response = await harness.app.inject({
    method: "GET",
    url: "/api/capabilities",
  });
  return response;
}

describe("getCapabilities", () => {
  it("says everything is off on an installation with nothing configured, without a token", async () => {
    const response = await capabilitiesWith({});

    expect(response.statusCode).toBe(200);
    expect(
      Object.values(CapabilitiesSchema.parse(response.json())),
    ).toStrictEqual([false, false, false]);
  }, 120_000);

  it("says the pages can be read when a model is configured", async () => {
    const response = await capabilitiesWith({
      NUTREVO_AI_PROVIDER: "http",
      NUTREVO_AI_BASE_URL: "https://models.example.com/v1",
      NUTREVO_AI_MODEL: "some-model",
      NUTREVO_AI_API_KEY: "not-a-real-key",
    });

    expect(CapabilitiesSchema.parse(response.json()).pageReading).toBe(true);
  }, 120_000);

  it("is only booleans: no provider, no model, nothing about a key", async () => {
    const response = await capabilitiesWith({
      NUTREVO_AI_PROVIDER: "http",
      NUTREVO_AI_BASE_URL: "https://models.example.com/v1",
      NUTREVO_AI_MODEL: "some-model",
      NUTREVO_AI_API_KEY: "not-a-real-key",
      NUTREVO_SEARCH_PROVIDER: "duckduckgo",
    });

    const body = CapabilitiesSchema.parse(response.json());
    expect(body.pageReading).toBe(true);
    expect(body.webSearch).toBe(true);
    for (const value of Object.values(body)) {
      expect(typeof value).toBe("boolean");
    }
    const text = response.body;
    for (const leak of [
      "some-model",
      "models.example.com",
      "not-a-real-key",
      "duckduckgo",
      "http",
    ]) {
      expect(text).not.toContain(leak);
    }
  }, 120_000);
});

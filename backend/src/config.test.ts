import { describe, expect, it } from "vitest";
import {
  ConfigError,
  DEFAULT_APP_DB,
  DEFAULT_MONGO_HOST,
  DEFAULT_PORT,
  parseConfig,
  redactConfig,
  redactMongoUri,
} from "./config.js";

/** The least an environment needs for Mongo to be configurable. */
const credentials = {
  NV_APP_USER: "nutrevo_app",
  NV_APP_PASSWORD: "a-password",
};

describe("parseConfig", () => {
  it("builds the Mongo uri from the parts, with directConnection", () => {
    const config = parseConfig({ ...credentials });

    expect(config.mongoUri).toBe(
      `mongodb://nutrevo_app:a-password@${DEFAULT_MONGO_HOST}/${DEFAULT_APP_DB}` +
        `?directConnection=true&authSource=${DEFAULT_APP_DB}`,
    );
    expect(config.mongoDbName).toBe(DEFAULT_APP_DB);
    expect(config.port).toBe(DEFAULT_PORT);
  });

  it("escapes a password that would break the uri", () => {
    const config = parseConfig({
      ...credentials,
      NV_APP_PASSWORD: "p@ss:w/ord",
    });

    expect(config.mongoUri).toContain("nutrevo_app:p%40ss%3Aw%2Ford@");
  });

  it("lets NUTREVO_MONGO_URI override every part", () => {
    const uri = "mongodb://elsewhere:27017/db_other?directConnection=true";
    const config = parseConfig({ NUTREVO_MONGO_URI: uri });

    expect(config.mongoUri).toBe(uri);
  });

  it("dies at once when Mongo is not configured at all", () => {
    expect(() => parseConfig({})).toThrow(ConfigError);
    expect(() => parseConfig({})).toThrow(/NV_APP_USER/);
  });

  it("dies on a port that is not a port", () => {
    expect(() =>
      parseConfig({ ...credentials, NV_BACKEND_PORT: "70000" }),
    ).toThrow(ConfigError);
  });

  it("dies when the http ai provider has no key", () => {
    expect(() =>
      parseConfig({ ...credentials, NUTREVO_AI_PROVIDER: "http" }),
    ).toThrow(/NUTREVO_AI_API_KEY/);
  });

  it("falls back to no ai provider at all, rather than to invented products", () => {
    // The worst an unconfigured boot can do is find nothing. Serving the fake
    // catalogue to a real person would be worse, so the default is `none` and a
    // machine that wants the fake asks for it.
    expect(parseConfig({ ...credentials }).ai.provider).toBe("none");
  });

  it("reads an empty variable as «not set» rather than as an empty value", () => {
    const config = parseConfig({ ...credentials, NUTREVO_AI_MODEL: "  " });
    expect(config.ai.model).toBeUndefined();
  });

  it("prefers the NUTREVO_ alias a container sets on purpose", () => {
    const config = parseConfig({
      ...credentials,
      NV_APP_DB: "db_from_env_file",
      NUTREVO_APP_DB: "db_from_container",
    });

    expect(config.mongoDbName).toBe("db_from_container");
  });
});

describe("redactConfig", () => {
  it("never prints a password or a key", () => {
    const config = parseConfig({
      ...credentials,
      NUTREVO_AI_PROVIDER: "http",
      NUTREVO_AI_API_KEY: "sk-the-secret-key",
      NV_SESSION_SECRET: "the-session-secret",
    });

    const printed = JSON.stringify(redactConfig(config));

    expect(printed).not.toContain("a-password");
    expect(printed).not.toContain("sk-the-secret-key");
    expect(printed).not.toContain("the-session-secret");
    expect(printed).toContain("***:***@");
  });
});

describe("redactMongoUri", () => {
  it("takes the credentials out and leaves the rest readable", () => {
    expect(
      redactMongoUri("mongodb://user:pw@127.0.0.1:27017/db_nutrevo?x=1"),
    ).toBe("mongodb://***:***@127.0.0.1:27017/db_nutrevo?x=1");
  });

  it("leaves a uri without credentials alone", () => {
    expect(redactMongoUri("mongodb://127.0.0.1:27017/db_nutrevo")).toBe(
      "mongodb://127.0.0.1:27017/db_nutrevo",
    );
  });
});

describe("the discovery chain", () => {
  /** The environment of a machine with nothing of the chain configured. */
  function base(): NodeJS.ProcessEnv {
    return {
      NUTREVO_MONGO_URI: "mongodb://127.0.0.1:27017/db_nutrevo",
      NUTREVO_APP_DB: "db_nutrevo",
    };
  }

  it("is off by default, which is what runs on the machine today", () => {
    const config = parseConfig(base());

    // Steps 4 and 5 off, no cache. Steps 1, 2, 3 and 6 work regardless, and that is
    // the point: the application is better today with the model still off.
    expect(config.search.provider).toBe("none");
    expect(config.barcodeDirectory).toBe("none");
    expect(config.redisUrl).toBeUndefined();
  });

  it("refuses to start with exa and no key, rather than searching nothing", () => {
    // Somebody who wrote `exa` meant to switch step 5 on. Starting with it silently
    // off is how a deployment ends up believing it searches the web when it does not.
    expect(() =>
      parseConfig({ ...base(), NUTREVO_SEARCH_PROVIDER: "exa" }),
    ).toThrow(ConfigError);
  });

  it("asks nothing of duckduckgo, which needs no key", () => {
    expect(
      parseConfig({ ...base(), NUTREVO_SEARCH_PROVIDER: "duckduckgo" }).search
        .provider,
    ).toBe("duckduckgo");
  });

  it("never prints the search key nor the cache url", () => {
    const printed = JSON.stringify(
      redactConfig(
        parseConfig({
          ...base(),
          NUTREVO_SEARCH_PROVIDER: "exa",
          NUTREVO_SEARCH_API_KEY: "exa-the-secret-key",
          NUTREVO_REDIS_URL: "redis://user:a-cache-password@127.0.0.1:6379",
        }),
      ),
    );

    expect(printed).not.toContain("exa-the-secret-key");
    expect(printed).not.toContain("a-cache-password");
  });
});

describe("the monthly budgets and the search tariff", () => {
  it("are off by default: no budget invented, no tariff invented", () => {
    const config = parseConfig({ ...credentials });

    expect(config.ai.monthlyBudgetUsd).toBeUndefined();
    expect(config.search.monthlyBudgetUsd).toBeUndefined();
    expect(config.search.costPerRequestUsd).toBeUndefined();
  });

  it("reads dollars with decimals", () => {
    const config = parseConfig({
      ...credentials,
      NUTREVO_AI_MONTHLY_BUDGET_USD: "5",
      NUTREVO_SEARCH_MONTHLY_BUDGET_USD: "10.50",
      NUTREVO_SEARCH_COST_PER_REQUEST_USD: "0.007",
    });

    expect(config.ai.monthlyBudgetUsd).toBe(5);
    expect(config.search.monthlyBudgetUsd).toBe(10.5);
    expect(config.search.costPerRequestUsd).toBe(0.007);
  });

  it("dies on an amount that is not a positive number", () => {
    for (const bad of ["abc", "-1", "0", "1,5"]) {
      expect(() =>
        parseConfig({
          ...credentials,
          NUTREVO_SEARCH_MONTHLY_BUDGET_USD: bad,
        }),
      ).toThrow(ConfigError);
    }
  });
});

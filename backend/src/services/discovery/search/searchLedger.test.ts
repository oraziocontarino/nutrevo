/**
 * Every call to the web search leaves a row, and the row is the same whether the call
 * worked or not.
 *
 * The test that counts is the failing one: a ledger written only on success would
 * under-count exactly the calls that cost something and gave nothing.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { parseConfig } from "../../../config.js";
import {
  createRepositories,
  type Repositories,
} from "../../../repositories/index.js";
import { startTestMongo, type TestMongo } from "../../../test/mongo.js";
import { createSearchProvider } from "./index.js";

const KEY = "exa-secret-key-for-tests";

function configOf(extra: NodeJS.ProcessEnv = {}) {
  return parseConfig({
    NODE_ENV: "test",
    NUTREVO_MONGO_URI: "mongodb://127.0.0.1:27017/db_nutrevo_unused",
    NUTREVO_SEARCH_PROVIDER: "exa",
    NUTREVO_SEARCH_API_KEY: KEY,
    NUTREVO_SEARCH_COST_PER_REQUEST_USD: "0.007",
    ...extra,
  });
}

const ANSWER = {
  results: [
    { title: "Adult chicken", url: "https://example.com/a", text: "x" },
  ],
};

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

function searchWith(fetchImpl: typeof fetch, extra: NodeJS.ProcessEnv = {}) {
  const provider = createSearchProvider(configOf(extra), {
    fetchImpl,
    searchCalls: repositories.searchCalls,
  });
  if (provider === null) {
    throw new Error("the provider must be built");
  }
  return provider;
}

describe("the ledger of the web search", () => {
  it("records a search that worked, with OUR estimate and no declared cost", async () => {
    const provider = searchWith(
      async () => new Response(JSON.stringify(ANSWER)),
    );

    const hits = await provider.search("royal canin adult", 3);
    expect(hits).toHaveLength(1);

    const rows = await repositories.searchCalls.recent(10);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      provider: "exa",
      operation: "search",
      outcome: "ok",
      estimatedCostUsd: 0.007,
    });
    // Exa declares nothing: a declared cost here would be a guess dressed as a fact.
    expect(rows[0]?.costUsd).toBeUndefined();
    expect(rows[0]?.httpStatus).toBeUndefined();
  });

  it("records a search that failed too, and the status the service answered", async () => {
    const provider = searchWith(
      async () =>
        new Response(JSON.stringify({ tag: "NO_MORE_CREDITS" }), {
          status: 402,
        }),
    );

    expect(await provider.search("royal canin adult", 3)).toEqual([]);

    const rows = await repositories.searchCalls.recent(10);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      provider: "exa",
      outcome: "unavailable",
      httpStatus: 402,
    });
  });

  it("records a network failure and an unreadable answer, each as itself", async () => {
    await searchWith(async () => {
      throw new Error("offline");
    }).search("a", 3);
    await searchWith(async () => new Response("not json")).search("b", 3);

    const outcomes = (await repositories.searchCalls.recent(10))
      .map((row) => row.outcome)
      .sort();
    expect(outcomes).toEqual(["failed", "invalid_response"]);
  });

  it("writes no estimate when the tariff is not configured", async () => {
    const provider = searchWith(
      async () => new Response(JSON.stringify(ANSWER)),
      { NUTREVO_SEARCH_COST_PER_REQUEST_USD: "" },
    );
    await provider.search("a", 3);

    const [row] = await repositories.searchCalls.recent(1);
    expect(row?.estimatedCostUsd).toBeUndefined();
  });

  it("never stores the key, or the text of the page", async () => {
    await searchWith(async () => new Response(JSON.stringify(ANSWER))).search(
      "a",
      3,
    );

    const stored = JSON.stringify(
      await mongo.db.collection("nv_search_calls").find({}).toArray(),
    );
    expect(stored).not.toContain(KEY);
    expect(stored).not.toContain("Adult chicken");
  });

  it("does not fail the search when the ledger cannot be written", async () => {
    const reported: unknown[] = [];
    const provider = createSearchProvider(configOf(), {
      fetchImpl: async () => new Response(JSON.stringify(ANSWER)),
      searchCalls: {
        ...repositories.searchCalls,
        insert: async () => {
          throw new Error("mongo is down");
        },
      },
      onLedgerError: (error) => reported.push(error),
    });

    expect(await provider?.search("a", 3)).toHaveLength(1);
    expect(reported).toHaveLength(1);
  });
});

/**
 * The whole lookup path, with the fake provider: the five outcomes, the cost guard,
 * the answer that does not pass its schema, and who may read a search.
 *
 * The task runner is the inline one under `NODE_ENV=test`, so the search is over by
 * the time `createLookup` answers and nothing here waits on a clock.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  LookupResultSchema,
  ProblemSchema,
  type LookupFailureReason,
} from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import {
  createFakeAiProvider,
  FAKE_INVALID_ANSWER_BARCODE,
  FAKE_NOT_FOUND_QUERY,
  FAKE_UNAVAILABLE_QUERY,
} from "../services/ai/fakeAiProvider.js";
import { AppError } from "../plugins/errorHandler.js";
import { aProduct, anEvaluation } from "../test/factories.js";
import { signIn } from "../test/auth.js";
import { startTestApp, testConfig, type TestApp } from "../test/app.js";
import type { AiProvider } from "../services/ai/index.js";

let harness: TestApp;

beforeAll(async () => {
  // This whole file is about what the AI does, so it asks for the fake catalogue
  // explicitly: the default provider is `none`, which answers nothing.
  harness = await startTestApp({
    config: testConfig({ NUTREVO_AI_PROVIDER: "fake" }),
  });
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
});

describe("createLookup: the catalogue is asked first", () => {
  it("resolves a product that is already stored", async () => {
    const caller = await signIn(harness.app);
    const product = await harness.app.repositories.products.insert(
      aProduct({ barcode: "8012345678907" }),
    );
    await harness.app.repositories.evaluations.insert(
      anEvaluation(product.id, product),
    );

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { barcode: "8012345678907" },
    });

    expect(response.statusCode).toBe(201);
    const result = LookupResultSchema.parse(response.json());
    expect(result.status).toBe("resolved");
    if (result.status === "resolved") {
      expect(result.product.id).toBe(product.id);
    }
  });

  it("never calls the AI for a product that is already stored", async () => {
    // The point of the whole service, proved rather than asserted: the provider
    // throws the moment anybody touches it, so a catalogue hit that reached the AI
    // could not possibly answer `resolved`.
    let touched = 0;
    const refuses = (): never => {
      touched += 1;
      throw new Error("the AI must not be called for a stored product");
    };

    const forbidden: AiProvider = {
      name: "forbidden",
      model: "none",
      rationaleSource: "ai",
      searchProduct: refuses,
      extractRecipe: refuses,
      writeRationale: refuses,
    };

    const guarded = await startTestApp({ ai: forbidden });
    try {
      await ensureIndexes(guarded.mongo.db);
      const caller = await signIn(guarded.app);
      const product = await guarded.app.repositories.products.insert(
        aProduct({ barcode: "8012345678907" }),
      );
      await guarded.app.repositories.evaluations.insert(
        anEvaluation(product.id, product),
      );

      const response = await guarded.app.inject({
        method: "POST",
        url: "/api/lookups",
        headers: caller.headers,
        payload: { barcode: "8012345678907" },
      });

      expect(response.statusCode).toBe(201);
      expect(LookupResultSchema.parse(response.json()).status).toBe("resolved");
      expect(touched, "the AI was called and it should not have been").toBe(0);
      expect(await guarded.app.repositories.aiCalls.count()).toBe(0);
    } finally {
      await guarded.stop();
    }
    // A Mongo in memory of its own has to start inside the test, because the
    // provider is part of how the service is built. That is a boot, not a wait.
  }, 120_000);
});

describe("createLookup: what the AI finds", () => {
  it("resolves a single confident candidate found by its barcode", async () => {
    // By its **barcode**, and that is the whole of it: a code read off a tin is
    // that tin, so the chain may extract, judge and register without asking.
    // The same candidate reached by a name — however complete the name — is a
    // proposal and is offered instead (`catalogueSearch.ts`).
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { barcode: "8012345678907" },
    });

    expect(response.statusCode).toBe(201);
    const result = LookupResultSchema.parse(response.json());
    expect(result.status).toBe("resolved");
    if (result.status === "resolved") {
      expect(result.product.brand).toBe("Buona Crocchetta");
      // The grade is the engine's, not the AI's.
      expect(result.evaluation.criteria).toHaveLength(7);
      expect(result.evaluation.scoringVersion).not.toBe("");
      expect(result.evaluation.rationaleSource).toBe("ai");
    }

    expect(await harness.app.repositories.products.count()).toBe(1);
    expect(await harness.app.repositories.evaluations.count()).toBe(1);
  });

  it("asks the user when it finds several, and never more than three", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { query: "qualcosa di simile al salmone" },
    });

    const result = LookupResultSchema.parse(response.json());
    expect(result.status).toBe("candidates");
    if (result.status === "candidates") {
      expect(result.candidates.length).toBeLessThanOrEqual(3);
      expect(result.candidates.length).toBeGreaterThan(0);
      // Closest first.
      const confidences = result.candidates.map(
        (candidate) => candidate.confidence,
      );
      expect([...confidences].sort((a, b) => b - a)).toStrictEqual(confidences);
    }

    // Nothing is registered while the user has not chosen.
    expect(await harness.app.repositories.products.count()).toBe(0);
  });

  it("answers not_found when the search finds nothing", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { query: FAKE_NOT_FOUND_QUERY },
    });

    expect(response.statusCode).toBe(201);
    expect(LookupResultSchema.parse(response.json()).status).toBe("not_found");
  });

  it("answers not_found, and not a fault, when the provider cannot be reached", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { query: FAKE_UNAVAILABLE_QUERY },
    });

    // The person asked for a product we could not find: that is what they are told.
    // Which of our suppliers was down is for the log, and for the ledger.
    expect(response.statusCode).toBe(201);
    expect(LookupResultSchema.parse(response.json())).toMatchObject({
      status: "not_found",
      reason: "no_match",
    });
  });
});

describe("an AI answer that does not pass its schema", () => {
  it("is thrown away, ends not_found and leaves the database clean", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      // By code: a name is a proposal and never reaches an extraction, so it
      // could never reach the malformed answer this test is about.
      payload: { barcode: FAKE_INVALID_ANSWER_BARCODE },
    });

    expect(response.statusCode).toBe(201);
    expect(LookupResultSchema.parse(response.json())).toMatchObject({
      status: "not_found",
      reason: "no_match",
    });

    // Nothing of a malformed answer reaches the catalogue.
    expect(await harness.app.repositories.products.count()).toBe(0);
    expect(await harness.app.repositories.evaluations.count()).toBe(0);

    // And the ledger has the call, filed as what it was.
    const calls = await harness.app.repositories.aiCalls.recent(10);
    expect(
      calls.some((call) => call.outcome === "invalid_response"),
      "the failed call is not in nv_ai_calls",
    ).toBe(true);
  });

  it("ends the search that found nothing and the one whose AI answered nonsense in the same way", async () => {
    // Both are «non l'abbiamo trovato» to the person. The difference — a clean
    // nothing, or a supplier that broke — lives in the ledger and in the log.
    const caller = await signIn(harness.app);

    const empty = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { query: FAKE_NOT_FOUND_QUERY },
    });
    expect(empty.statusCode).toBe(201);

    const broken = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { barcode: FAKE_INVALID_ANSWER_BARCODE },
    });
    expect(broken.statusCode).toBe(201);

    const rows = await harness.mongo.db
      .collection("nv_lookups")
      .find({})
      .sort({ createdAt: 1 })
      .toArray();

    expect(rows.map((row) => row["status"])).toStrictEqual([
      "not_found",
      "not_found",
    ]);
    expect(rows[1]?.["failureReason"]).toBeUndefined();
  });
});

describe("selectLookupCandidate", () => {
  /** Opens a lookup that is waiting for a choice. */
  async function withCandidates(headers: { authorization: string }) {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers,
      payload: { query: "qualcosa di simile al salmone" },
    });

    const result = LookupResultSchema.parse(response.json());
    if (result.status !== "candidates") {
      throw new Error("the fake provider did not propose candidates");
    }

    return result;
  }

  it("resolves the candidate the user picked", async () => {
    const caller = await signIn(harness.app);
    const pending = await withCandidates(caller.headers);
    const chosen = pending.candidates[0];

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/lookups/${pending.lookupId}/select`,
      headers: caller.headers,
      payload: {
        choice: { kind: "candidate", candidateId: chosen?.candidateId },
      },
    });

    expect(response.statusCode).toBe(200);
    const result = LookupResultSchema.parse(response.json());
    expect(result.status).toBe("resolved");
    if (result.status === "resolved") {
      expect(result.product.name).toBe(chosen?.name);
    }
    expect(await harness.app.repositories.products.count()).toBe(1);
  });

  it("records that the user turned every candidate down", async () => {
    const caller = await signIn(harness.app);
    const pending = await withCandidates(caller.headers);

    const response = await harness.app.inject({
      method: "POST",
      url: `/api/lookups/${pending.lookupId}/select`,
      headers: caller.headers,
      payload: { choice: { kind: "none" } },
    });

    expect(response.statusCode).toBe(200);
    expect(LookupResultSchema.parse(response.json()).status).toBe("not_found");

    const row = await harness.mongo.db
      .collection("nv_lookups")
      .findOne({ status: "not_found" });

    // The only trace of a search the catalogue missed.
    expect(row?.["discardedAllCandidates"]).toBe(true);
  });
});

describe("who may read a search", () => {
  it("answers lookup_not_found, never 403, for a lookup of another user", async () => {
    const mine = await signIn(harness.app, { email: "sara@example.com" });
    const theirs = await signIn(harness.app, { email: "luca@example.com" });

    const created = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: mine.headers,
      payload: { query: "qualcosa di simile al salmone" },
    });
    const { lookupId } = LookupResultSchema.parse(created.json());

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/lookups/${lookupId}`,
      headers: theirs.headers,
    });

    // 404 and not 403: the existence of somebody else's search is not revealed.
    expect(response.statusCode).toBe(404);
    expect(ProblemSchema.parse(response.json()).code).toBe("lookup_not_found");
  });

  it("answers lookup_expired for a lookup past its time", async () => {
    const caller = await signIn(harness.app);
    const created = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { query: "qualcosa di simile al salmone" },
    });
    const { lookupId } = LookupResultSchema.parse(created.json());

    // The TTL index sweeps at its own pace; the deadline is checked on the read.
    await harness.mongo.db
      .collection("nv_lookups")
      .updateOne(
        { status: "candidates" },
        { $set: { expiresAt: new Date("2020-01-01T00:00:00.000Z") } },
      );

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/lookups/${lookupId}`,
      headers: caller.headers,
    });

    expect(response.statusCode).toBe(410);
    expect(ProblemSchema.parse(response.json()).code).toBe("lookup_expired");
  });

  it("refuses a caller with no token at all", async () => {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      payload: { query: "Buona Crocchetta Adult Chicken & Rice" },
    });

    expect(response.statusCode).toBe(401);
  });
});

describe("the cost guard", () => {
  it("answers rate_limited once the user has spent their window", async () => {
    // Two searches per window, so the third one is refused. The limit is read from
    // the configuration, not written into the service.
    const limited = await startTestApp({
      config: testConfig({
        NUTREVO_AI_PROVIDER: "fake",
        NUTREVO_LOOKUP_RATE_LIMIT: "2",
      }),
    });

    try {
      await ensureIndexes(limited.mongo.db);
      const caller = await signIn(limited.app);

      const search = async () =>
        limited.app.inject({
          method: "POST",
          url: "/api/lookups",
          headers: caller.headers,
          payload: { query: FAKE_NOT_FOUND_QUERY },
        });

      expect((await search()).statusCode).toBe(201);
      expect((await search()).statusCode).toBe(201);

      const refused = await search();
      expect(refused.statusCode).toBe(429);
      expect(ProblemSchema.parse(refused.json()).code).toBe("rate_limited");
    } finally {
      await limited.stop();
    }
  }, 120_000);

  it("counts the window per user, so one caller cannot spend another's", async () => {
    const limited = await startTestApp({
      config: testConfig({
        NUTREVO_AI_PROVIDER: "fake",
        NUTREVO_LOOKUP_RATE_LIMIT: "1",
      }),
    });

    try {
      await ensureIndexes(limited.mongo.db);
      const first = await signIn(limited.app, { email: "sara@example.com" });
      const second = await signIn(limited.app, { email: "luca@example.com" });

      const search = async (headers: { authorization: string }) =>
        limited.app.inject({
          method: "POST",
          url: "/api/lookups",
          headers,
          payload: { query: FAKE_NOT_FOUND_QUERY },
        });

      expect((await search(first.headers)).statusCode).toBe(201);
      expect((await search(first.headers)).statusCode).toBe(429);
      expect((await search(second.headers)).statusCode).toBe(201);
    } finally {
      await limited.stop();
    }
  }, 120_000);
});

describe("the ledger", () => {
  it("records every call without the key and without the answer", async () => {
    const caller = await signIn(harness.app);

    await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { query: "Buona Crocchetta Adult Chicken & Rice" },
    });

    const calls = await harness.app.repositories.aiCalls.recent(10);
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((call) => call.provider === "fake")).toBe(true);
    expect(calls.map((call) => call.operation)).toContain("searchProduct");

    const dumped = JSON.stringify(
      await harness.mongo.db.collection("nv_ai_calls").find({}).toArray(),
    );
    expect(dumped).not.toContain("apiKey");
    expect(dumped).not.toContain("rationale");
  });
});

describe("a search that broke is not a product that does not exist", () => {
  /** Opens a lookup for this caller and settles it as `failed`. */
  async function aFailedLookup(
    userId: string,
    failureReason: LookupFailureReason,
  ): Promise<string> {
    const owned = await harness.app.repositories.lookups.insert({
      userId,
      status: "pending",
      request: { query: "qualcosa che il fornitore non ha potuto cercare" },
      expiresAt: new Date(Date.now() + 600_000),
    });

    await harness.app.repositories.lookups.settle(owned.lookup.id, {
      status: "failed",
      failureReason,
    });

    return owned.lookup.id;
  }

  it("reads back as failed with its reason, never as not_found", async () => {
    // The lie this test exists to stop: the AI is unreachable for a moment and the
    // user is told the product does not exist.
    const caller = await signIn(harness.app);
    const lookupId = await aFailedLookup(caller.user.id, "ai_unavailable");

    const response = await harness.app.inject({
      method: "GET",
      url: `/api/lookups/${lookupId}`,
      headers: caller.headers,
    });

    // Reading the lookup succeeded; it is the lookup that failed. No 502, no 503.
    expect(response.statusCode).toBe(200);
    const result = LookupResultSchema.parse(response.json());
    expect(result.status).toBe("failed");
    if (result.status === "failed") {
      expect(result.failureReason).toBe("ai_unavailable");
    }
  });

  it("stays apart from an empty search all the way to the client", async () => {
    const caller = await signIn(harness.app);

    const empty = await harness.app.inject({
      method: "POST",
      url: "/api/lookups",
      headers: caller.headers,
      payload: { query: FAKE_NOT_FOUND_QUERY },
    });
    const emptyResult = LookupResultSchema.parse(empty.json());
    expect(emptyResult.status).toBe("not_found");

    const broken = await aFailedLookup(caller.user.id, "timeout");
    const read = await harness.app.inject({
      method: "GET",
      url: `/api/lookups/${broken}`,
      headers: caller.headers,
    });

    expect(LookupResultSchema.parse(read.json()).status).toBe("failed");
  });

  it("answers failed when the chosen candidate cannot be registered", async () => {
    const fake = createFakeAiProvider();
    const breaks: AiProvider = {
      name: fake.name,
      model: fake.model,
      rationaleSource: fake.rationaleSource,
      searchProduct: fake.searchProduct.bind(fake),
      writeRationale: fake.writeRationale.bind(fake),
      extractRecipe: () => {
        throw new AppError("ai_unavailable");
      },
    };

    const brittle = await startTestApp({ ai: breaks });

    try {
      await ensureIndexes(brittle.mongo.db);
      const caller = await signIn(brittle.app);

      const opened = await brittle.app.inject({
        method: "POST",
        url: "/api/lookups",
        headers: caller.headers,
        payload: { query: "qualcosa di simile al salmone" },
      });
      const pending = LookupResultSchema.parse(opened.json());
      if (pending.status !== "candidates") {
        throw new Error("the provider did not propose candidates");
      }

      const response = await brittle.app.inject({
        method: "POST",
        url: `/api/lookups/${pending.lookupId}/select`,
        headers: caller.headers,
        payload: {
          choice: {
            kind: "candidate",
            candidateId: pending.candidates[0]?.candidateId,
          },
        },
      });

      expect(response.statusCode).toBe(200);
      const result = LookupResultSchema.parse(response.json());
      expect(result.status).toBe("failed");
      if (result.status === "failed") {
        expect(result.failureReason).toBe("ai_unavailable");
      }
    } finally {
      await brittle.stop();
    }
  }, 120_000);
});

/**
 * `POST /api/scan/refinements` — the one paid call of the scanning screen.
 *
 * Three promises are proved here, and only one of them is about the happy path.
 * The route sits behind a token because it costs money; it is limited **per
 * person** because an optical reader pointed at a table produces frames for as
 * long as nobody picks the phone up, and a limit per address would not touch that;
 * and it refuses a reading too short to carry a brand before it reaches the model
 * at all, because a call that cannot succeed is only a cost.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ScanRefinementSchema, type ScanRefinement } from "@nutrevo/contracts";
import { ensureIndexes } from "../plugins/indexes.js";
import { signIn } from "../test/auth.js";
import { startTestApp, type TestApp } from "../test/app.js";
import { SCAN_REFINE_RATE_LIMIT } from "../services/rateLimiter.js";
import type { ScanRefiner } from "../services/scan/index.js";

/** What the camera read off a pack, mistakes included. */
const READING = "PURlNA 0NE\nADUIT CHICKEN\ncrocchette per gatto 1,5 kg";

/** A refiner that answers the same thing every time and counts its calls. */
function stubRefiner(
  answer: ScanRefinement | null = {
    text: "Purina One Adult Chicken crocchette per gatto 1,5 kg",
    brand: "Purina One",
    name: "Adult Chicken",
    confidence: 0.92,
  },
): ScanRefiner & { calls: number } {
  const refiner = {
    calls: 0,
    refine: async () => {
      refiner.calls += 1;
      return answer;
    },
  };

  return refiner;
}

let harness: TestApp;
let refiner: ScanRefiner & { calls: number };

beforeAll(async () => {
  refiner = stubRefiner();
  harness = await startTestApp({ scanRefiner: refiner });
}, 120_000);

afterAll(async () => {
  await harness.stop();
});

beforeEach(async () => {
  await harness.mongo.clear();
  await ensureIndexes(harness.mongo.db);
  refiner.calls = 0;
});

describe("refining what the camera read", () => {
  it("answers the tidied reading to a signed in caller", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/scan/refinements",
      headers: caller.headers,
      payload: { text: READING },
    });

    expect(response.statusCode).toBe(200);
    const refinement = ScanRefinementSchema.parse(response.json());
    expect(refinement.brand).toBe("Purina One");
    expect(refiner.calls).toBe(1);
  });

  it("refuses an anonymous caller, and does not reach the model", async () => {
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/scan/refinements",
      payload: { text: READING },
    });

    expect(response.statusCode).toBe(401);
    expect(refiner.calls).toBe(0);
  });

  it("answers 401 and not 422 to an anonymous caller with a bad body", async () => {
    // The order of the guards: a stranger must not be told anything about the
    // shape of a body they are not allowed to send at all.
    const response = await harness.app.inject({
      method: "POST",
      url: "/api/scan/refinements",
      payload: { text: 42 },
    });

    expect(response.statusCode).toBe(401);
  });

  it("refuses a reading too short to carry a brand, without calling the model", async () => {
    const caller = await signIn(harness.app);

    const response = await harness.app.inject({
      method: "POST",
      url: "/api/scan/refinements",
      headers: caller.headers,
      payload: { text: "ADUIT" },
    });

    expect(response.statusCode).toBe(422);
    expect(refiner.calls).toBe(0);
  });

  it("bites per person: one caller's limit does not touch another's", async () => {
    const sara = await signIn(harness.app, { email: "sara@example.com" });
    const luca = await signIn(harness.app, { email: "luca@example.com" });

    const refine = (headers: { authorization: string }) =>
      harness.app.inject({
        method: "POST",
        url: "/api/scan/refinements",
        headers,
        payload: { text: READING },
      });

    // Spend Sara's whole allowance.
    for (
      let attempt = 0;
      attempt < SCAN_REFINE_RATE_LIMIT.limit;
      attempt += 1
    ) {
      expect((await refine(sara.headers)).statusCode).toBe(200);
    }

    const refused = await refine(sara.headers);
    expect(refused.statusCode).toBe(429);
    expect(refused.json()).toMatchObject({ code: "rate_limited" });
    // The refusal costs nothing: the model is not reached past the limit.
    expect(refiner.calls).toBe(SCAN_REFINE_RATE_LIMIT.limit);

    // Luca has his own counter, and a busy stranger is not his problem.
    expect((await refine(luca.headers)).statusCode).toBe(200);
  });
});

describe("when no model is configured", () => {
  let quiet: TestApp;

  beforeAll(async () => {
    // `null` is what the configuration builds without a key: the project runs
    // without one, and this route says so rather than pretending.
    quiet = await startTestApp({ scanRefiner: null });
  }, 120_000);

  afterAll(async () => {
    await quiet.stop();
  });

  it("answers 503 rather than inventing a reading", async () => {
    const caller = await signIn(quiet.app);

    const response = await quiet.app.inject({
      method: "POST",
      url: "/api/scan/refinements",
      headers: caller.headers,
      payload: { text: READING },
    });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({ code: "ai_unavailable" });
  });
});

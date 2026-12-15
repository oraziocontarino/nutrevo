/**
 * The counter itself: the window, what it does when the window closes, and what it
 * puts in Mongo — which must never be a credential.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ensureIndexes } from "../plugins/indexes.js";
import { COLLECTIONS } from "../repositories/collections.js";
import {
  createRateLimitRepository,
  type RateLimitRepository,
} from "../repositories/rateLimitRepository.js";
import { startTestMongo, type TestMongo } from "../test/mongo.js";
import { createRateLimiter, type RateLimiter } from "./rateLimiter.js";

let mongo: TestMongo;
let repository: RateLimitRepository;
let limiter: RateLimiter;

/** Three in a minute, so a test says what it means in four lines. */
const RULE = { limit: 3, windowSeconds: 60 };

const NOW = new Date("2026-03-14T08:00:00.000Z");

/** An instant that many seconds after `NOW`. */
function at(seconds: number): Date {
  return new Date(NOW.getTime() + seconds * 1000);
}

beforeAll(async () => {
  mongo = await startTestMongo();
  repository = createRateLimitRepository(mongo.db);
  limiter = createRateLimiter(repository);
}, 120_000);

afterAll(async () => {
  await mongo.stop();
});

beforeEach(async () => {
  await mongo.clear();
  await ensureIndexes(mongo.db);
});

describe("the window", () => {
  it("allows up to the limit and refuses what comes after", async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(
        limiter.hit("login", "sara@example.com", RULE, NOW),
      ).resolves.toMatchObject({ allowed: true });
    }

    await expect(
      limiter.hit("login", "sara@example.com", RULE, NOW),
    ).resolves.toMatchObject({ allowed: false });
  });

  it("starts again once the window has closed, without waiting for the TTL sweep", async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await limiter.hit("login", "sara@example.com", RULE, NOW);
    }

    // Mongo sweeps expired documents at its own pace — once a minute, give or take
    // — so the row is still there. The window has to be read off the document.
    await expect(repository.count()).resolves.toBe(1);
    await expect(
      limiter.hit("login", "sara@example.com", RULE, at(61)),
    ).resolves.toMatchObject({ allowed: true });
  });

  it("asks the caller to wait for what is left of the window, never for zero", async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await limiter.hit("login", "sara@example.com", RULE, NOW);
    }

    const verdict = await limiter.hit(
      "login",
      "sara@example.com",
      RULE,
      at(45),
    );

    expect(verdict.allowed).toBe(false);
    expect(verdict.retryAfterSeconds).toBe(15);
  });

  it("counts each target on its own, and each scope on its own", async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await limiter.hit("login", "sara@example.com", RULE, NOW);
    }

    await expect(
      limiter.hit("login", "altra@example.com", RULE, NOW),
    ).resolves.toMatchObject({ allowed: true });
    // Same address, other scope: asking for a reset is not signing in.
    await expect(
      limiter.hit("password_reset", "sara@example.com", RULE, NOW),
    ).resolves.toMatchObject({ allowed: true });
  });

  it("matches an address whatever case it is written in", async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await limiter.hit("login", "sara@example.com", RULE, NOW);
    }

    await expect(
      limiter.hit("login", "Sara@Example.COM", RULE, NOW),
    ).resolves.toMatchObject({ allowed: false });
  });

  it("forgets a target when told to", async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      await limiter.hit("login", "sara@example.com", RULE, NOW);
    }

    await limiter.forget("login", "sara@example.com");

    await expect(
      limiter.hit("login", "sara@example.com", RULE, NOW),
    ).resolves.toMatchObject({ allowed: true });
  });
});

describe("what ends up in the collection", () => {
  it("keeps an address readable, so an operator can tell whose counter it is", async () => {
    await limiter.hit("login", "Sara@Example.com", RULE, NOW);

    const stored = await mongo.db
      .collection(COLLECTIONS.rateLimits)
      .findOne({});

    expect(stored?.["key"]).toBe("login:sara@example.com");
  });

  it("never keeps a reset token, only its fingerprint", async () => {
    const token = "un-selettore-che-sembra-un-segreto";
    await limiter.hit("password_reset_spend", token, RULE, NOW);

    const stored = await mongo.db
      .collection(COLLECTIONS.rateLimits)
      .findOne({});

    expect(JSON.stringify(stored)).not.toContain(token);
    expect(stored?.["key"]).toMatch(/^password_reset_spend:[0-9a-f]{64}$/);
  });
});

/**
 * The attempt limits, counted **per target and not per caller**.
 *
 * nginx already limits by address, and that is a different job: it stops one machine
 * from flooding the service. It does nothing about the two attacks that matter here,
 * because both spread themselves over many addresses:
 *
 *  - a thousand passwords tried against **one account** from a thousand machines;
 *  - a thousand reset links sent to **one person's inbox**, which turns our service
 *    into somebody else's nuisance.
 *
 * So the key is the thing being attacked — the address, the token — and never the
 * caller. The counters live in Mongo (`nv_rate_limits`), because a counter in memory
 * is reset by a restart and unknown to a second process.
 *
 * **A successful attempt forgets its counter.** Someone who mistypes their password
 * four times and then gets it right starts from zero again, which is the difference
 * between a limit on an attack and a punishment for being human.
 */
import { createHash } from "node:crypto";
import type { RateLimitRepository } from "../repositories/index.js";

/** One limit: how many attempts, over how long. */
export interface RateLimitRule {
  readonly limit: number;
  readonly windowSeconds: number;
}

/**
 * Signing in, per address.
 *
 * Ten in a quarter of an hour. A person who has forgotten which of their two
 * passwords it is tries three or four times; nobody types ten wrong ones in fifteen
 * minutes. It is also short enough that a locked out owner is back in business
 * before they have finished being annoyed — and the counter is forgotten the moment
 * one attempt succeeds, so the usual case never reaches it at all.
 */
export const LOGIN_RATE_LIMIT: RateLimitRule = {
  limit: 10,
  windowSeconds: 15 * 60,
};

/**
 * Asking for a reset link, per address.
 *
 * Five in an hour. Here the thing being protected is not our database but somebody
 * else's inbox: one person asking again because the first mail has not arrived needs
 * two or three, never five. Past that the request is taken and answered exactly as
 * before — it simply stops producing a link. See `requestPasswordReset`.
 */
export const PASSWORD_RESET_REQUEST_RATE_LIMIT: RateLimitRule = {
  limit: 5,
  windowSeconds: 60 * 60,
};

/**
 * Spending a reset token, per token.
 *
 * Ten in an hour. Guessing the secret half is hopeless — it is 256 bits — so this is
 * not there to stop a guess: it is there to cap what one token can cost us, because
 * every attempt pays for a `scrypt`. Ten is well above what a person clicking the
 * link in their mail will ever do.
 */
export const PASSWORD_RESET_SPEND_RATE_LIMIT: RateLimitRule = {
  limit: 10,
  windowSeconds: 60 * 60,
};

/**
 * Refining a camera reading, **per person**.
 *
 * Thirty in ten minutes. This is the one limit of this file that does not protect
 * an account: it protects the bill. The scanning screen refines only when the
 * framing has been still for nearly a second and the reading has actually changed,
 * so a person scanning a shelf of boxes spends a handful; thirty is well past a
 * careful session and nowhere near what a phone left face up on a table would
 * produce, which is the case this exists for.
 *
 * Per person and not per address on purpose: a limit by address is nginx's job and
 * says nothing at all about one signed in phone with a camera pointed at nothing.
 */
export const SCAN_REFINE_RATE_LIMIT: RateLimitRule = {
  limit: 30,
  windowSeconds: 10 * 60,
};

/** What is being counted. The scope keeps two limits on one address apart. */
export type RateLimitScope =
  "login" | "password_reset" | "password_reset_spend" | "scan_refine";

/** What one attempt left behind. */
export interface RateLimitVerdict {
  /** `false` once the attempt that has just been counted is past the limit. */
  readonly allowed: boolean;
  /** How long the caller is asked to wait, in seconds. At least one. */
  readonly retryAfterSeconds: number;
}

/** The limits, as the services use them. */
export interface RateLimiter {
  /** Counts one attempt against a target and says whether it may go on. */
  hit(
    scope: RateLimitScope,
    target: string,
    rule: RateLimitRule,
    now?: Date,
  ): Promise<RateLimitVerdict>;
  /** Forgets the counter of a target, which is what a success does. */
  forget(scope: RateLimitScope, target: string): Promise<void>;
}

/**
 * The key of a target, built here and nowhere else.
 *
 * An address goes in as it is, lower case: it is already in `nv_users`, and an
 * operator looking at a counter has to be able to tell whose it is. **A token goes
 * in as a fingerprint**, never as itself — this collection must stay worthless to
 * whoever reads it.
 */
function keyOf(scope: RateLimitScope, target: string): string {
  const normalized =
    scope === "password_reset_spend"
      ? createHash("sha256").update(target, "utf8").digest("hex")
      : target.trim().toLowerCase();

  return `${scope}:${normalized}`;
}

/** Builds the limiter on the repository. */
export function createRateLimiter(
  repository: RateLimitRepository,
): RateLimiter {
  return {
    async hit(scope, target, rule, now = new Date()) {
      const state = await repository.hit(
        keyOf(scope, target),
        rule.windowSeconds,
        now,
      );

      const remainingMs = state.expiresAt.getTime() - now.getTime();

      return {
        allowed: state.count <= rule.limit,
        // At least a second: `Retry-After: 0` reads as «try again straight away»,
        // which is the opposite of what has just been said.
        retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
      };
    },

    async forget(scope, target) {
      await repository.clear(keyOf(scope, target));
    },
  };
}

/**
 * The point of this test is the first case: it reads the contract's own enum and
 * demands a verdict for every single reason. If tomorrow a fifth one is added to
 * `LookupFailureReasonSchema`, this turns red instead of letting the new reason slip
 * silently into the «no retry» fallback.
 */
import { describe, expect, it } from "vitest";
import { LookupFailureReasonSchema } from "@nutrevo/contracts";
import type { LookupFailureReason } from "@nutrevo/contracts";
import {
  RETRYABLE_LOOKUP_FAILURE_REASONS,
  isRetryableLookupFailureReason,
  lookupFailureView,
} from "./lookupFailure.js";

/** What each of the contract's reasons is worth a retry for. Written out, on purpose. */
const EXPECTED: Readonly<Record<LookupFailureReason, boolean>> = {
  timeout: true,
  ai_unavailable: true,
  ai_invalid_response: false,
  extraction_failed: false,
};

describe("isRetryableLookupFailureReason", () => {
  it("classifies every reason the contract declares", () => {
    const reasons = LookupFailureReasonSchema.options;

    // Nobody added a reason to the contract without deciding about it here.
    expect([...reasons].sort()).toEqual(Object.keys(EXPECTED).sort());

    for (const reason of reasons) {
      expect({
        reason,
        retryable: isRetryableLookupFailureReason(reason),
      }).toEqual({
        reason,
        retryable: EXPECTED[reason],
      });
    }
  });

  it("holds exactly the retryable ones in its list", () => {
    expect([...RETRYABLE_LOOKUP_FAILURE_REASONS].sort()).toEqual(
      Object.entries(EXPECTED)
        .filter(([, retryable]) => retryable)
        .map(([reason]) => reason)
        .sort(),
    );
  });

  it("does not invite a retry when the server said nothing", () => {
    expect(isRetryableLookupFailureReason(undefined)).toBe(false);
  });
});

describe("lookupFailureView", () => {
  it("passes the server's reason through as the key to translate", () => {
    expect(
      lookupFailureView({
        status: "failed",
        lookupId: "lk_1",
        reason: "server",
        serverReason: "extraction_failed",
      }),
    ).toEqual({ key: "extraction_failed", canRetry: false });
  });

  it("falls back to `unknown` when the server broke without saying why", () => {
    expect(
      lookupFailureView({
        status: "failed",
        lookupId: "lk_1",
        reason: "server",
      }),
    ).toEqual({ key: "unknown", canRetry: false });
  });

  it("invites a retry when the client itself ran out of readings", () => {
    expect(
      lookupFailureView({
        status: "failed",
        lookupId: "lk_1",
        reason: "timeout",
      }),
    ).toEqual({ key: "timeout", canRetry: true });
  });

  it("invites a retry when the request was refused", () => {
    expect(lookupFailureView({ status: "failed", reason: "api" })).toEqual({
      key: "unknown",
      canRetry: true,
    });
  });
});

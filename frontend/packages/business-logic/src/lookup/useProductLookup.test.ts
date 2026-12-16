/**
 * The three things about the retry that are worth a test: that it waits the growing
 * amounts it promises, that it **stops on unmount**, and that it gives up instead of
 * reading forever.
 *
 * The second one is the classic defect — a screen left behind that keeps asking the
 * server — and it is invisible without fake timers, which is why it has a test of its
 * own rather than a comment.
 */
import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  installFetch,
  json,
  problem,
  renderHookWithStore,
  type RecordedRequest,
} from "../test/harness.js";
import { aCandidate } from "../test/fixtures.js";
import { MAX_LOOKUP_POLL_ATTEMPTS } from "./lookupState.js";
import { useProductLookup } from "./useProductLookup.js";

const LOOKUP_ID = "6710f2b1c8a4e2b9d1f0a3d1";

const pending = { status: "pending", lookupId: LOOKUP_ID };
const candidates = {
  status: "candidates",
  lookupId: LOOKUP_ID,
  candidates: [aCandidate("6710f2b1c8a4e2b9d1f0a3d2")],
};

function readings(calls: RecordedRequest[]): RecordedRequest[] {
  return calls.filter((call) => call.method === "GET");
}

/**
 * Lets every wait the hook could schedule run out.
 *
 * One `advanceTimersByTime` is not enough: each reading schedules the next one only
 * after its answer has been handled, so the clock has to be pushed again once React
 * has settled.
 */
async function runEveryWait(): Promise<void> {
  for (let round = 0; round < MAX_LOOKUP_POLL_ATTEMPTS + 2; round += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
  }
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useProductLookup", () => {
  it("reads the lookup again after 1s, then 2s, until it answers candidates", async () => {
    let readingsSoFar = 0;
    const calls = installFetch((request) => {
      if (request.method === "POST") {
        return json(pending, 201);
      }
      readingsSoFar += 1;
      return json(readingsSoFar === 1 ? pending : candidates);
    });

    const { result } = renderHookWithStore(() => useProductLookup());

    await act(async () => {
      result.current.submit({ query: "buona crocchetta" });
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.state.status).toBe("pending");
    expect(readings(calls)).toHaveLength(0);

    // Nothing happens before the first second is up.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(999);
    });
    expect(readings(calls)).toHaveLength(0);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(readings(calls)).toHaveLength(1);
    expect(result.current.state).toEqual({
      status: "pending",
      lookupId: LOOKUP_ID,
      attempt: 1,
    });

    // The second wait is twice the first, not another second.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1999);
    });
    expect(readings(calls)).toHaveLength(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(readings(calls)).toHaveLength(2);
    expect(result.current.state).toEqual({
      status: "candidates",
      lookupId: LOOKUP_ID,
      candidates: candidates.candidates,
    });

    // And then it stops: a settled lookup is not read again.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(readings(calls)).toHaveLength(2);
  });

  it("stops reading on unmount, and does not start again", async () => {
    const calls = installFetch((request) =>
      request.method === "POST" ? json(pending, 201) : json(pending),
    );

    const { result, unmount } = renderHookWithStore(() => useProductLookup());

    await act(async () => {
      result.current.submit({ query: "buona crocchetta" });
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(result.current.state.status).toBe("pending");

    unmount();

    await runEveryWait();

    expect(readings(calls)).toHaveLength(0);
  });

  it("gives up with `timeout` once the attempts are spent", async () => {
    const calls = installFetch((request) =>
      request.method === "POST" ? json(pending, 201) : json(pending),
    );

    const { result } = renderHookWithStore(() => useProductLookup());

    await act(async () => {
      result.current.submit({ query: "buona crocchetta" });
      await vi.advanceTimersByTimeAsync(0);
    });

    await runEveryWait();

    expect(readings(calls)).toHaveLength(MAX_LOOKUP_POLL_ATTEMPTS);
    expect(result.current.state).toEqual({
      status: "failed",
      reason: "timeout",
      lookupId: LOOKUP_ID,
    });
  });

  it("stops reading when the lookup has expired under it", async () => {
    const calls = installFetch((request) =>
      request.method === "POST"
        ? json(pending, 201)
        : problem(410, "lookup_expired"),
    );

    const { result } = renderHookWithStore(() => useProductLookup());

    await act(async () => {
      result.current.submit({ query: "buona crocchetta" });
      await vi.advanceTimersByTimeAsync(0);
    });

    await runEveryWait();

    const { state } = result.current;
    expect(state.status).toBe("failed");
    expect(state.status === "failed" && state.reason).toBe("api");
    expect(state.status === "failed" && state.error?.code).toBe(
      "lookup_expired",
    );
    expect(readings(calls)).toHaveLength(1);
  });
  it("tells a search the server gave up on from one that found nothing", async () => {
    // The two must not collapse into one state: «the AI was unreachable» invites a
    // retry, «this product does not exist» does not.
    const failed = {
      status: "failed",
      lookupId: LOOKUP_ID,
      failureReason: "ai_unavailable",
    };
    const calls = installFetch((request) =>
      request.method === "POST" ? json(pending, 201) : json(failed),
    );

    const { result } = renderHookWithStore(() => useProductLookup());

    await act(async () => {
      result.current.submit({ query: "buona crocchetta" });
      await vi.advanceTimersByTimeAsync(0);
    });

    await runEveryWait();

    expect(result.current.state).toEqual({
      status: "failed",
      reason: "server",
      serverReason: "ai_unavailable",
      lookupId: LOOKUP_ID,
    });

    // It stopped at the first reading: `failed` settles the search.
    expect(readings(calls)).toHaveLength(1);
  });

  it("keeps not_found meaning that the AI looked and found nothing", async () => {
    installFetch((request) =>
      request.method === "POST"
        ? json(
            { status: "not_found", lookupId: LOOKUP_ID, reason: "no_match" },
            201,
          )
        : json(pending),
    );

    const { result } = renderHookWithStore(() => useProductLookup());

    await act(async () => {
      result.current.submit({ query: "prodotto introvabile" });
      await vi.advanceTimersByTimeAsync(0);
    });

    expect(result.current.state).toEqual({
      status: "notFound",
      lookupId: LOOKUP_ID,
      // Il motivo arriva dal contratto e non si perde: la frase che l'app dice
      // dipende da lui.
      reason: "no_match",
    });
  });
});

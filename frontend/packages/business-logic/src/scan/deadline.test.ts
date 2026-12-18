/**
 * A wait that can end.
 *
 * The defect this is written against: `prepareRecognizer` had no deadline, so a
 * request that was blocked rather than refused left the viewfinder saying «sto
 * preparando il lettore…» for ever. Nothing failed, nothing timed out, nothing
 * was ever said — the one state a reader cannot act on, held indefinitely.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { awaitWithin } from "./deadline.js";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("awaitWithin", () => {
  it("hands back the value when the work finishes in time", async () => {
    const settled = awaitWithin(Promise.resolve("ready"), { deadlineMs: 100 });

    await vi.advanceTimersByTimeAsync(1);

    await expect(settled).resolves.toEqual({ done: true, value: "ready" });
  });

  it("gives up when the work never finishes", async () => {
    const settled = awaitWithin(new Promise<string>(() => undefined), {
      deadlineMs: 100,
    });

    await vi.advanceTimersByTimeAsync(100);

    await expect(settled).resolves.toEqual({ done: false });
  });

  it("says it is taking a while before it says it has given up", async () => {
    // The whole point: «lento» and «rotto» are different sentences, and a reader
    // owed the first was being shown nothing at all.
    const onSlow = vi.fn();
    const settled = awaitWithin(new Promise<string>(() => undefined), {
      deadlineMs: 100,
      slowAfterMs: 20,
      onSlow,
    });

    await vi.advanceTimersByTimeAsync(20);
    expect(onSlow).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(80);
    await expect(settled).resolves.toEqual({ done: false });
    // Once, never again: it is a transition and not a tick.
    expect(onSlow).toHaveBeenCalledTimes(1);
  });

  it("never says it is slow when it was not", async () => {
    const onSlow = vi.fn();
    const settled = awaitWithin(Promise.resolve(7), {
      deadlineMs: 100,
      slowAfterMs: 20,
      onSlow,
    });

    await vi.advanceTimersByTimeAsync(100);

    await expect(settled).resolves.toEqual({ done: true, value: 7 });
    expect(onSlow).not.toHaveBeenCalled();
  });

  it("gives up at once when the work is abandoned", async () => {
    // The barcode won. Waiting out a thirty second deadline for a reading
    // nobody wants any more would hold the whole machine shut.
    const controller = new AbortController();
    const settled = awaitWithin(new Promise<string>(() => undefined), {
      deadlineMs: 100_000,
      signal: controller.signal,
    });

    controller.abort();

    await expect(settled).resolves.toEqual({ done: false });
  });

  it("treats a rejection as «did not happen», never as a throw", async () => {
    // Its callers are a frame loop and a reader contract that promises never to
    // reject; a helper that threw would put a `try` back around both.
    const settled = awaitWithin(Promise.reject(new Error("no")), {
      deadlineMs: 100,
    });

    await vi.advanceTimersByTimeAsync(1);

    await expect(settled).resolves.toEqual({ done: false });
  });

  it("leaves no timer behind when the work finishes first", async () => {
    await awaitWithin(Promise.resolve("ready"), {
      deadlineMs: 100,
      slowAfterMs: 20,
      onSlow: () => undefined,
    });

    // A timer per frame, left running under a live camera, is how a scanning
    // screen quietly becomes the reason a phone gets warm.
    expect(vi.getTimerCount()).toBe(0);
  });
});

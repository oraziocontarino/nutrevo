/**
 * The two runners, which is the whole reason background work is injectable.
 *
 * If these two ever behaved the same way, either production would block on the AI
 * search or the tests would start waiting on a clock.
 */
import { describe, expect, it } from "vitest";
import { deferredTaskRunner, inlineTaskRunner } from "./taskRunner.js";

describe("inlineTaskRunner", () => {
  it("has finished the work by the time run resolves", async () => {
    let done = false;
    const runner = inlineTaskRunner();

    await runner.run(async () => {
      await Promise.resolve();
      done = true;
    });

    // No waiting, no polling: this is what keeps a lookup test deterministic.
    expect(done).toBe(true);
  });

  it("reports a task that rejected instead of letting it escape", async () => {
    const failures: unknown[] = [];
    const runner = inlineTaskRunner((error) => failures.push(error));

    await expect(
      runner.run(() => Promise.reject(new Error("boom"))),
    ).resolves.toBeUndefined();

    expect(failures).toHaveLength(1);
  });
});

describe("deferredTaskRunner", () => {
  it("returns before the work has started, so the answer goes out first", async () => {
    let done = false;
    const runner = deferredTaskRunner();

    await runner.run(async () => {
      await Promise.resolve();
      done = true;
    });

    expect(done).toBe(false);
  });

  it("does run the work, right after the current turn", async () => {
    let done = false;
    const runner = deferredTaskRunner();

    await runner.run(async () => {
      await Promise.resolve();
      done = true;
    });

    await new Promise<void>((resolve) => {
      setImmediate(() => {
        setImmediate(resolve);
      });
    });

    expect(done).toBe(true);
  });

  it("reports a task that rejected instead of taking the process down", async () => {
    const failures: unknown[] = [];
    const runner = deferredTaskRunner((error) => failures.push(error));

    await runner.run(() => Promise.reject(new Error("boom")));
    await new Promise<void>((resolve) => {
      setImmediate(() => {
        setImmediate(resolve);
      });
    });

    expect(failures).toHaveLength(1);
  });
});

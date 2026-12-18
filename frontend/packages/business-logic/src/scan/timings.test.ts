/**
 * The clock, and the three numbers it has to keep.
 *
 * Written before the code it measures, because the whole point of this file is
 * that we stopped guessing: two diagnoses of the scanning screen were wrong, and
 * both were wrong for the same reason — nobody had ever timed anything on the
 * device the complaint came from.
 */
import { describe, expect, it } from "vitest";
import { noTimings, withPrepare, withRead } from "./timings.js";

describe("what the reader's device actually took", () => {
  it("starts with nothing measured", () => {
    expect(noTimings).toEqual({
      prepareMs: null,
      reads: 0,
      lastReadMs: null,
      longestReadMs: null,
      expiredReads: 0,
    });
  });

  it("keeps how long the engine took to arrive", () => {
    expect(withPrepare(noTimings, 8_412).prepareMs).toBe(8_412);
  });

  it("keeps the last reading and the longest one, and counts them", () => {
    const after = withRead(withRead(noTimings, 2_100, false), 900, false);

    expect(after.reads).toBe(2);
    expect(after.lastReadMs).toBe(900);
    expect(after.longestReadMs).toBe(2_100);
    expect(after.expiredReads).toBe(0);
  });

  /**
   * A reading the deadline cut off is still a reading that cost that much time,
   * and it is the one number that says the deadline is the thing in the way.
   */
  it("counts the readings the deadline cut off, and keeps their time too", () => {
    const after = withRead(withPrepare(noTimings, 1_000), 20_000, true);

    expect(after.expiredReads).toBe(1);
    expect(after.reads).toBe(1);
    expect(after.longestReadMs).toBe(20_000);
    expect(after.prepareMs).toBe(1_000);
  });

  it("never reports a negative duration, whatever the clock did", () => {
    expect(withPrepare(noTimings, -5).prepareMs).toBe(0);
    expect(withRead(noTimings, -5, false).lastReadMs).toBe(0);
  });
});

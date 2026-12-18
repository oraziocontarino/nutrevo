/**
 * How long this device actually took, in numbers it can show.
 *
 * ## Why it exists
 *
 * Because two diagnoses of the scanning screen were wrong, and both were wrong
 * the same way: the accuracy of a reading had been measured carefully, over
 * twenty four synthetic packs, and its **duration** had never been measured at
 * all — least of all on a phone, which is the only machine any of this runs on.
 * «The recognition is probably too slow» and «the recognition is probably fine»
 * were, until this file, the same kind of statement.
 *
 * So: three durations and two counts, kept while a scan is running, shown on the
 * screen where the reader can read them out, and nowhere else.
 *
 * ## What may be measured, and what may not
 *
 * **Durations leave the device; content never does.** Not the frame, not the
 * text, not a word of it — there is nothing here but milliseconds and counts,
 * and there is nothing in a millisecond that says what somebody was pointing a
 * camera at. That is the whole reason this is a separate, tiny, pure module: the
 * shape of what gets reported is declared in one place and can be read in ten
 * seconds.
 *
 * Pure, immutable and platform free, like everything else in this folder that is
 * not a hook: a test hands it durations and reads off what it kept.
 */

/** What a scan has cost so far, as far as anybody has measured. */
export interface ScanTimings {
  /** How long the engine took to arrive, or `null` before it was asked for. */
  readonly prepareMs: number | null;
  /** How many frames were handed to the recogniser, expired ones included. */
  readonly reads: number;
  /** The most recent reading's duration, or `null` before the first one. */
  readonly lastReadMs: number | null;
  /** The worst one so far: the number a deadline has to clear. */
  readonly longestReadMs: number | null;
  /**
   * How many readings the deadline cut off.
   *
   * The one number that distinguishes «the recogniser is slow» from «the
   * recogniser never finishes», which from the reader's chair look identical and
   * which need opposite fixes.
   */
  readonly expiredReads: number;
}

/** Nothing measured yet. */
export const noTimings: ScanTimings = {
  prepareMs: null,
  reads: 0,
  lastReadMs: null,
  longestReadMs: null,
  expiredReads: 0,
};

/**
 * A duration, made safe to show.
 *
 * Clocks go backwards — a device that re-syncs its time mid-scan, a test that
 * hands over whatever it likes — and «preparazione −4 s» on a screen is worse
 * than no number at all, because it is the kind of thing that makes somebody
 * distrust the numbers beside it too.
 */
function sane(ms: number): number {
  return Number.isFinite(ms) && ms > 0 ? Math.round(ms) : 0;
}

/** How long getting the engine ready took. */
export function withPrepare(timings: ScanTimings, ms: number): ScanTimings {
  return { ...timings, prepareMs: sane(ms) };
}

/**
 * One reading, and whether the deadline ended it.
 *
 * An expired reading is counted as a reading and its time is kept: it is time
 * the reader spent waiting, and the fact that it bought nothing is exactly what
 * the count beside it says.
 */
export function withRead(
  timings: ScanTimings,
  ms: number,
  expired: boolean,
): ScanTimings {
  const took = sane(ms);

  return {
    ...timings,
    reads: timings.reads + 1,
    lastReadMs: took,
    longestReadMs: Math.max(took, timings.longestReadMs ?? 0),
    expiredReads: timings.expiredReads + (expired ? 1 : 0),
  };
}

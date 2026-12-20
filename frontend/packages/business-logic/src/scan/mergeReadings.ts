/**
 * Putting the readings of one burst together into the one text worth paying for.
 *
 * ## What this replaces
 *
 * One frame, one reading, send it. A recogniser pointed at a curved, shiny,
 * unevenly lit box returns a *different* handful of mistakes from every frame of
 * the same pack, so «the reading that happened to be in hand when the window
 * closed» is a coin toss dressed up as a measurement. Worse, it threw away the
 * one piece of evidence a burst produces for free: **agreement**.
 *
 * ## The rule
 *
 * `tesseract` reports a confidence for every word it returns, from 0 to 100, and
 * that number is the only thing here that is not ours. Each reading contributes,
 * per word, its confidence as a fraction of one — and the contributions add up
 * across readings. So:
 *
 *  - a word two readings both saw at 40 scores 0.8 and survives;
 *  - the same word seen once at 40 scores 0.4 and does not.
 *
 * That is «two readings that agree beat one that was sure» stated as arithmetic
 * rather than as a preference. It is additive and not a maximum on purpose: a
 * maximum would make a second reading worthless, which is the behaviour the burst
 * exists to stop.
 *
 * **At most one contribution per reading.** A word the same reading repeats is
 * one reading's opinion however often it is printed, and letting it add twice
 * would let a single frame out-vote agreement — which is precisely the thing
 * being measured.
 *
 * ## What it is not
 *
 * It does not merge *characters*. `PURlNA` and `PURINA` are two different words
 * here and neither helps the other, because deciding that a lowercase L was meant
 * to be an I is a judgement about Italian pet food brands and that judgement
 * belongs to the model at the other end of `POST /api/scan/refinements`, which
 * has the vocabulary for it. This file only decides **what to send**; it never
 * invents a letter nobody read.
 *
 * ## And why the sweep made it stronger, not older
 *
 * The readings merged here no longer come from one held framing but from a
 * turning one (`SCAN-SWEEP.md`): every zone of the label crosses the front band
 * in two to four of the collected frames, so agreement here is agreement between
 * *different angles* on the same print — which is exactly what cannot lie the
 * same way twice. The band cut upstream (`band.ts`) is what keeps the curved
 * edges out of the jury: a word enters the tally only from frames that saw it
 * flat. The threshold stays at six tenths until measurement says otherwise.
 */
import type { Reading } from "./ocrContract.js";
import { normalizeWord } from "./textGate.js";

/**
 * The least a word must score to be sent.
 *
 * Six tenths: one reading at sixty, or two at thirty. Sixty is where `tesseract`'s
 * own confidence stops meaning «I read this» and starts meaning «something was
 * there» — below it the returned token is typically label artwork, a barcode's
 * own bars or the edge of the tin. Two agreeing readings clear it at thirty each,
 * which is the point: agreement is allowed to rescue a word neither frame was
 * sure of, and nothing else is.
 */
export const MIN_MERGED_WORD_SCORE = 0.6;

/** One word that survived, with the evidence behind it. */
export interface MergedWord {
  /** The spelling of the reading that was surest of it. */
  readonly text: string;
  /** The confidences that vouched for it, added up. One reading at 90 is 0.9. */
  readonly score: number;
}

/** What a burst amounts to. */
export interface MergedReading {
  /** The words, in the order they were first read, for the refinement. */
  readonly text: string;
  readonly words: readonly MergedWord[];
}

interface Tally {
  text: string;
  bestConfidence: number;
  score: number;
  order: number;
}

/** One reading's opinion: its best confidence per distinct word. */
function opinionsOf(
  reading: Reading,
): ReadonlyMap<string, { readonly text: string; readonly confidence: number }> {
  const opinions = new Map<
    string,
    { readonly text: string; readonly confidence: number }
  >();

  for (const word of reading.words) {
    const key = normalizeWord(word.text);
    if (key.length === 0) continue;
    const held = opinions.get(key);
    if (held !== undefined && held.confidence >= word.confidence) continue;
    opinions.set(key, { text: word.text, confidence: word.confidence });
  }

  return opinions;
}

/**
 * The one text a burst is worth sending.
 *
 * The order is first-appearance across the readings in the order they were taken,
 * which keeps the brand in front of the name on a pack where the recogniser read
 * them top to bottom — and which is deterministic, so two identical bursts
 * produce one identical request and the text gate downstream can tell they are
 * the same.
 */
export function mergeReadings(readings: readonly Reading[]): MergedReading {
  const tallies = new Map<string, Tally>();
  let seen = 0;

  for (const reading of readings) {
    for (const [key, opinion] of opinionsOf(reading)) {
      const held = tallies.get(key);
      if (held === undefined) {
        tallies.set(key, {
          text: opinion.text,
          bestConfidence: opinion.confidence,
          score: opinion.confidence / 100,
          order: seen,
        });
        seen += 1;
        continue;
      }
      held.score += opinion.confidence / 100;
      if (opinion.confidence > held.bestConfidence) {
        held.bestConfidence = opinion.confidence;
        held.text = opinion.text;
      }
    }
  }

  const kept = [...tallies.values()]
    .filter((tally) => tally.score >= MIN_MERGED_WORD_SCORE)
    .sort((left, right) => left.order - right.order);

  return {
    text: kept.map((tally) => tally.text).join(" "),
    words: kept.map((tally) => ({ text: tally.text, score: tally.score })),
  };
}

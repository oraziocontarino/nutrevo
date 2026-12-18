/**
 * The number, before and after.
 *
 * ## The question
 *
 * The reading did not work. Two causes were suspected: the recogniser was handed
 * the whole scene instead of the window the reader had been asked to fill, and
 * the picture was shrunk rather than treated. «Fixed» is not a claim anybody can
 * check, so this file counts.
 *
 * Over a set of synthetic packs, under light and blur the camera actually
 * produces, it runs the capture that shipped and the capture that ships now, and
 * asks the same question of both: **did we end up with the brand and the name?**
 *
 * ## What the comparison is worth, stated plainly
 *
 * The recogniser here is a template matcher that knows the font and is told
 * where the lines are (`bench/scene.ts` says why, and what that costs). It is a
 * measure of **legibility**, not a measure of `tesseract`, and its absolute rate
 * means little. The two pipelines are measured with the same ruler on the same
 * frames, so the *ratio* is the claim, and the ratio is what is asserted below.
 *
 * The bench also models the web capture's arithmetic rather than calling it: a
 * canvas needs a browser, and this package may not import the design system.
 * Retuning `BarcodeScanner.tsx` without retuning `bench/scene.ts` leaves this
 * file measuring something that no longer ships. That is the known weakness of
 * it and is written here rather than discovered later.
 */
import { describe, expect, it } from "vitest";
import {
  makeScene,
  newCapture,
  oldCapture,
  readLine,
  shootFrame,
  SHIPPED_TREATMENT,
  type Pack,
  type Treatment,
} from "./bench/scene.js";
import { mergeReadings } from "./mergeReadings.js";
import type { Reading } from "./ocrContract.js";
import { DETAIL_SIDE, sharpnessOf } from "./sharpness.js";
import { READINGS_PER_BURST } from "./useOcrScan.js";
import type { Box, Frame, Picture } from "./bench/scene.js";

/**
 * Eight packs, with the brand large and the name small.
 *
 * The small line is the one that decides everything: eighteen sensor pixels of
 * cap height is a product name printed across a pack held a span away, which is
 * the gesture this whole screen is built around.
 */
const PACKS: readonly Pack[] = [
  { brand: "PURINA", name: "SENSITIVE", brandCapHeight: 44, nameCapHeight: 18 },
  { brand: "MONGE", name: "STERILISED", brandCapHeight: 40, nameCapHeight: 17 },
  { brand: "ALMO", name: "HOLISTIC", brandCapHeight: 46, nameCapHeight: 19 },
  { brand: "SCHESIR", name: "CHICKEN", brandCapHeight: 38, nameCapHeight: 16 },
  { brand: "TRAINER", name: "NATURAL", brandCapHeight: 42, nameCapHeight: 18 },
  {
    brand: "EXCLUSION",
    name: "MEDITERRANEO",
    brandCapHeight: 36,
    nameCapHeight: 15,
  },
  { brand: "FARMINA", name: "VETLIFE", brandCapHeight: 44, nameCapHeight: 20 },
  { brand: "GOURMET", name: "GOLD", brandCapHeight: 40, nameCapHeight: 17 },
];

/**
 * The blur of five consecutive frames of a hand that has just stopped.
 *
 * It settles and then drifts again, which is what a hand does and why one frame
 * is a gamble: whichever of these the old capture happened to land on, it took.
 */
const BURST_BLUR: readonly number[] = [3, 2, 1, 2, 4];

/** The grey grid the real component draws from the crop, modelled. */
function detailOf(picture: Picture): readonly number[] {
  const detail = new Array<number>(DETAIL_SIDE * DETAIL_SIDE).fill(0);
  const counts = new Array<number>(DETAIL_SIDE * DETAIL_SIDE).fill(0);
  for (let row = 0; row < picture.height; row += 1) {
    const cellRow = Math.min(
      DETAIL_SIDE - 1,
      Math.floor((row * DETAIL_SIDE) / picture.height),
    );
    for (let column = 0; column < picture.width; column += 1) {
      const cell =
        cellRow * DETAIL_SIDE +
        Math.min(
          DETAIL_SIDE - 1,
          Math.floor((column * DETAIL_SIDE) / picture.width),
        );
      detail[cell] =
        (detail[cell] ?? 0) + (picture.data[row * picture.width + column] ?? 0);
      counts[cell] = (counts[cell] ?? 0) + 1;
    }
  }

  return detail.map((total, cell) => total / Math.max(1, counts[cell] ?? 1));
}

/** Did we end up holding this pack's brand and its name? */
const recovered = (words: readonly string[], pack: Pack): boolean =>
  words.includes(pack.brand) && words.includes(pack.name);

/** One trial: the same five frames, read twice over. */
function trial(
  pack: Pack,
  seed: number,
): {
  readonly before: boolean;
  readonly after: Record<Treatment, boolean>;
} {
  const scene = makeScene(pack, seed);
  const frames = BURST_BLUR.map((radius) => shootFrame(scene, seed, radius));

  const lines = (processed: { picture: Picture; map: (box: Box) => Box }) => ({
    brand: readLine(
      processed.picture,
      processed.map(scene.brandBox),
      pack.brand.length,
    ),
    name: readLine(
      processed.picture,
      processed.map(scene.nameBox),
      pack.name.length,
    ),
  });

  /*
   * Before: one frame, whole, shrunk to 1024 — and the frame it got was
   * whichever one happened to be under the camera when the still window closed,
   * which is the last of the burst.
   */
  const last = frames.at(-1);
  const old = last === undefined ? null : lines(oldCapture(last));
  const before =
    old !== null && recovered([old.brand.text, old.name.text], pack);

  /* After: the whole burst, cropped and treated, the sharpest two read, merged. */
  const after = (treatment: Treatment): boolean => {
    const readings: Reading[] = frames
      .map((frame) => newCapture(frame, treatment))
      .map((processed) => ({
        processed,
        // Scored on the grey and never on a thresholded picture: a binarised
        // image has enormous edge energy whatever its focus, so ranking a burst
        // by it would be ranking it at random while looking like a measurement.
        focus: sharpnessOf(detailOf(processed.focus)),
      }))
      .sort((left, right) => right.focus - left.focus)
      .slice(0, READINGS_PER_BURST)
      .map(({ processed }) => {
        const read = lines(processed);

        return {
          text: `${read.brand.text} ${read.name.text}`,
          words: [
            { text: read.brand.text, confidence: read.brand.confidence },
            { text: read.name.text, confidence: read.name.confidence },
          ],
        };
      });

    return recovered(
      mergeReadings(readings).words.map((word) => word.text),
      pack,
    );
  };

  return {
    before,
    after: {
      none: after("none"),
      stretch: after("stretch"),
      sauvola: after("sauvola"),
    },
  };
}

/**
 * Quanto costa **preparare** un fotogramma, in millisecondi.
 *
 * Il banco contava quante confezioni si leggono e taceva sui tempi, e questo è
 * mezzo il motivo per cui l'accuratezza è stata ottimizzata due volte senza che
 * nessuno si accorgesse del prezzo. Qui si misura la sola aritmetica del
 * ritaglio — ritaglia, ingrandisci, tratta — che è l'unica metà che questo file
 * può misurare onestamente: il riconoscimento vero non gira qui, lo cronometra
 * `tools/ocrbench/run.mts` con `tesseract.js` in carne e ossa.
 */
function captureCost(treatment: Treatment, frames: readonly Frame[]): number {
  const started = performance.now();
  for (const frame of frames) newCapture(frame, treatment);

  return (performance.now() - started) / frames.length;
}

/**
 * Longer than a unit test's, because this is a bench: twenty four trials, five
 * frames each, every one of them synthesised, blurred, exposed, resampled and
 * read back in plain JavaScript. It takes a few seconds and the default five is
 * too tight on a loaded machine. Nx caches the result, so the cost is paid when
 * the scan code changes and not otherwise.
 */
const BENCH_TIMEOUT_MS = 30_000;

/** Each pack framed three times, so the count is not one lucky placement. */
const SEEDS = [11, 29, 47] as const;

/**
 * The three ways the crop is treated, measured side by side.
 *
 * `none` is there to keep the other two honest: a treatment that cannot beat an
 * untreated crop of the same size is arithmetic nobody is paying for, and
 * without this column the crop's own gain would be credited to it. It is also
 * the column that will speak up on the day the recogniser is swapped for one
 * that prefers raw pixels, which several modern ones do.
 */
const TREATMENTS: readonly Treatment[] = ["none", "stretch", "sauvola"];

describe("what the capture actually buys", () => {
  it(
    "reads more packs after the change than before it",
    () => {
      let before = 0;
      const after: Record<Treatment, number> = {
        none: 0,
        stretch: 0,
        sauvola: 0,
      };
      const total = PACKS.length * SEEDS.length;

      for (const pack of PACKS) {
        for (const seed of SEEDS) {
          const outcome = trial(pack, seed);
          if (outcome.before) before += 1;
          for (const treatment of TREATMENTS) {
            if (outcome.after[treatment]) after[treatment] += 1;
          }
        }
      }

      // Printed so the numbers are in the run's output and not only in a report
      // somebody has to be shown. The three «after» columns are the same crop
      // and the same burst treated three ways, which is the only way to say
      // which part of the change earned what.
      console.log(
        [
          `capture bench (${String(total)} trials), brand and name both recovered:`,
          `  before: whole frame, 1024, untreated  ${String(before)}`,
          ...TREATMENTS.map(
            (treatment) =>
              `  after:  crop, enlarged, ${treatment.padEnd(8)}      ${String(after[treatment])}`,
          ),
        ].join("\n"),
      );

      /*
       * E quanto costa, perché un banco che misura solo l'accuratezza è come si
       * finisce a spedire una pipeline più precisa e più lenta senza saperlo.
       */
      const costFrames = BURST_BLUR.map((radius) =>
        shootFrame(makeScene(PACKS[0] as Pack, SEEDS[0]), SEEDS[0], radius),
      );
      console.log(
        TREATMENTS.map(
          (treatment) =>
            `  costo del ritaglio, ${treatment.padEnd(8)} ${captureCost(treatment, costFrames).toFixed(1)} ms/fotogramma`,
        ).join("\n"),
      );

      const best = Math.max(...TREATMENTS.map((treatment) => after[treatment]));

      expect(best).toBeGreaterThan(before);
      /*
       * The bar, and where it comes from.
       *
       * It is a **regression guard**, not a target: the bench's absolute rate is
       * a property of a template matcher on a synthetic pack and nobody should
       * chase it. What it protects is the shape of the result — that cropping to
       * the window and treating the picture is worth most of the difference
       * between «almost nothing» and «most of them», which is the claim this
       * change makes. Drop the crop and this falls back to the number on the
       * left.
       */
      expect(before).toBeLessThanOrEqual(total * 0.1);
      expect(best).toBeGreaterThanOrEqual(total / 3);
      /*
       * And what ships has to be the best of the three.
       *
       * This is the line that chose it. The first attempt stretched the contrast
       * and then thresholded adaptively, on the reasoning that a glossy tin
       * arrives with its label squeezed into a third of the range — and the
       * measurement said both made it worse, because a recogniser binarises for
       * itself and we were taking the decision out of its hands with less
       * information than it has. If a treatment ever overtakes the plain crop,
       * this fails and the plain crop should give way to it.
       */
      expect(after[SHIPPED_TREATMENT]).toBe(best);
    },
    BENCH_TIMEOUT_MS,
  );
});

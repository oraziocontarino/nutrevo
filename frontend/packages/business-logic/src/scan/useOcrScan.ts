/**
 * Reading the front of a pack while the camera is already looking at it.
 *
 * The scanning screen does two things at once with one viewfinder. The barcode
 * reader runs as it always has; this hook runs beside it, reads the printed text
 * off the same frames, has the server tidy it into a brand and a name, and offers
 * that as a search. Nobody chooses between the two modes, because nobody should
 * have to declare what they are pointing a camera at.
 *
 * **The barcode always wins.** It is an exact datum; a reading is a probable one.
 * When a code appears the screen calls `abandon`, the reading in flight is
 * dropped, and nothing more is read — the lookup by code is already the better
 * answer, so everything this hook could still do is pure cost.
 *
 * ## One frame was a gamble, so now it is a handful
 *
 * The reader proposed recording five seconds of video and reading the best
 * frames of it. The intuition is right — a single frame is a coin toss — and the
 * video is not: capturing, encoding and decoding it costs a great deal and hands
 * back frames *worse* than the ones already passing under the camera. So the same
 * idea without the video. When the still window closes, the next few frames are
 * kept as they arrive, each is scored for focus (`sharpness.ts`), the sharpest
 * two are read, and what they **agree** on is what gets sent
 * (`mergeReadings.ts`).
 *
 * The refinement stays at **one call per burst**. Reading is free and runs on the
 * device; refining is not, and nothing here multiplies it.
 *
 * ## Where the money goes, and the four things that stop it
 *
 * Only the refinement costs anything. Everything in front of it is there to make
 * sure it is never spent on a request that could not have helped:
 *
 *  1. **the installation has to have it** — `enabled` comes from
 *     `GET /api/capabilities`, and where there is no model the optical reader is
 *     never even downloaded, let alone run;
 *  2. **the framing has to be still** for `STILLNESS_WINDOW_MS`, and the frame has
 *     to be bright enough and busy enough to hold print (`frameGate.ts`);
 *  3. **the reading has to be new** — richer than a handful of characters, and
 *     carrying at least one word the last paid reading did not (`textGate.ts`);
 *  4. **one refusal is final** — a server that says it cannot refine is not asked
 *     again for the rest of the session.
 *
 * The debounce is in rule 2 and it is a **trailing** one: the burst starts at the
 * *end* of the still window, never at its beginning. That is not a detail. The
 * first frames of a still run are the blurriest — the hand is still settling — and
 * a leading debounce would reliably collect the worst frames of every burst.
 *
 * ## Nothing leaves the device but words
 *
 * The recognition happens here, in the page or in the app. The frame itself is
 * never uploaded, never stored and never logged: what crosses the network is the
 * text, and only when all four rules above have let it through.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRefineScanTextMutation } from "@nutrevo/api-client";
import type { Species } from "@nutrevo/contracts";
import {
  initialStillness,
  observeFrame,
  type FrameVerdict,
  type Luma,
  type StillnessState,
} from "./frameGate.js";
import { awaitWithin } from "./deadline.js";
import { isWorthRefining } from "./textGate.js";
import { mergeReadings } from "./mergeReadings.js";
import {
  noTimings,
  withPrepare,
  withRead,
  type ScanTimings,
} from "./timings.js";
import { sharpnessOf } from "./sharpness.js";
import {
  prepareRecognizer as platformPrepareRecognizer,
  recognizeText as platformRecognizeText,
} from "./ocr.js";
import type {
  PrepareRecognizer,
  Reading,
  RecognizeText,
} from "./ocrContract.js";
import {
  viewfinderStatus,
  type ReaderPhase,
  type ViewfinderStatus,
} from "./viewfinderStatus.js";

/**
 * One frame, as this hook needs it.
 *
 * Structurally the `ScannedFrame` that `@nutrevo/design-system` hands over, and
 * declared again here because the two packages may not import each other: a
 * design system that knew about business logic, or the other way round, is the
 * arrow this project's lint exists to forbid. The duplication is safe in the one
 * way that matters — the app is where the camera component and this hook meet,
 * so a shape that drifts stops the app's typecheck, which is exactly where it
 * would be noticed.
 */
export interface CapturedPicture {
  /** The cropped, processed picture, in whatever form this platform's reader takes. */
  readonly imageUri: string;
  /**
   * A grey grid of the **same crop**, `DETAIL_SIDE` square, for the focus score.
   *
   * Not the frame gate's 8×8 thumbnail, which is far too coarse to tell a sharp
   * picture from a blurred one: every edge in the frame has been averaged away
   * before it gets there. See `sharpness.ts`.
   */
  readonly detail: readonly number[];
}

export interface CapturedFrame {
  /**
   * Renders the part of the frame the reader was asked to fill, ready to read.
   * Call it only while handling this frame.
   */
  readonly capture: () => CapturedPicture | null;
  /** An 8×8 grey thumbnail, 64 values from 0 to 255. */
  readonly luma: Luma;
}

/**
 * How many frames one burst keeps.
 *
 * Five. The camera is polled four times a second, so five frames is a shade over
 * a second of holding still — about as long as anybody keeps a phone against a
 * box after the screen has stopped asking them to. Fewer and the agreement rule
 * downstream has little to work with; more and the reader is waiting on frames
 * that are, by then, of a hand that has started to drift.
 */
export const BURST_FRAMES = 5;

/**
 * And how long it may take to collect them.
 *
 * A second and a half. The count closes the burst first whenever frames arrive at
 * their usual rate; this is the floor under a camera that has slowed down — a
 * busy phone, a backgrounded tab — so a burst can never hang waiting for a fifth
 * frame that is not coming.
 */
export const BURST_WINDOW_MS = 1500;

/**
 * How many of the burst's frames are actually read.
 *
 * Two, and the number is a cost. Recognition is free in money and expensive in
 * time: a second or two per frame on a mid-range phone, during which the reader
 * is holding a tin and watching a line that says «sto leggendo…». Two is also the
 * smallest number at which `mergeReadings.ts` means anything at all, since
 * agreement needs two witnesses. A third frame would add half again to the wait
 * for a third opinion that, on the same unmoved box, mostly repeats the first two.
 */
export const READINGS_PER_BURST = 2;

/**
 * When the engine's arrival stops being a wait nobody notices.
 *
 * Five seconds. Under one second a wait is not a wait; by about ten a person
 * holding a phone against a box has concluded that nothing is happening and has
 * started doing something else. Five sits in the middle, and it leaves the
 * remaining twenty-five seconds of the deadline as time the reader has been
 * *told* about rather than time they are guessing through.
 */
export const PREPARE_SLOW_MS = 5_000;

/**
 * And when it stops being a wait at all.
 *
 * Thirty seconds. The engine and the Italian dictionary are about four
 * megabytes: on any connection that is going to deliver them at all they arrive
 * well inside this, and on one that is not — a browser's shields refusing a
 * third-party request without erroring, a captive portal swallowing it, a shop
 * with one bar — nothing is going to arrive during this scan either.
 *
 * **It exists because its absence was the defect.** A blocked request neither
 * resolves nor rejects, so the previous version waited for ever, held `busy`
 * for ever, dropped every frame for ever, and said «sto preparando il
 * lettore…» the whole time. Thirty seconds is also short enough that the person
 * is still standing in front of the pack when they are told.
 */
export const PREPARE_DEADLINE_MS = 30_000;

/**
 * How long one frame may be read for.
 *
 * Twenty seconds. A recognition on a mid-range phone takes one to three; ten
 * would already be a device in trouble, and twenty is well past any answer
 * worth having. The same reasoning as above and the same failure if it were
 * missing: an engine that hangs mid-read would hold `busy` shut exactly as a
 * download that hangs did, and the camera would go on running for nothing.
 */
export const READ_DEADLINE_MS = 20_000;

/** What the screen offers once a reading has been tidied. */
export interface ScanSuggestion {
  readonly brand: string | null;
  readonly name: string | null;
}

export interface OcrScanOptions {
  /**
   * Whether this installation can refine a reading at all
   * (`capabilities.textRefinement`).
   *
   * When it cannot, **nothing is read**. That is a decision and not an oversight:
   * a raw reading is `PURlNA 0NE ADUIT`, which is useless as a search and, shown
   * as a preview, is us putting our own noise on the screen and calling it what
   * the camera saw. The barcode path is complete without any of it, so the honest
   * behaviour is to do nothing — silently, because a feature this installation
   * does not have is not a fault.
   */
  readonly enabled: boolean;
  readonly species?: Species;
  /** The reader. The platform's own, unless a test hands over its own. */
  readonly recognize?: RecognizeText;
  /** Getting the reader ready. The platform's own, unless a test hands over its own. */
  readonly prepare?: PrepareRecognizer;
}

export interface OcrScan {
  /** The tidied reading, for the preview. `null` until there is one. */
  readonly preview: string | null;
  /**
   * The brand and name to search for, when the server vouched for them.
   *
   * `null` whenever it did not — the model was not sure enough, or what it
   * proposed was not in the text it was given. The preview can be present while
   * this is `null`, and that pairing is the point: the reader sees the tidied
   * words without being told a brand nobody read.
   */
  readonly suggestion: ScanSuggestion | null;
  /** A reading or a refinement is in flight. */
  readonly isReading: boolean;
  /**
   * How long this device actually took, for the screen to show.
   *
   * **It is here because its absence cost two wrong diagnoses.** The accuracy of
   * a reading had been measured over twenty four synthetic packs; its duration
   * had never been measured on anything, least of all on a phone, which is the
   * only machine this runs on. Durations and counts only: see `timings.ts` for
   * why nothing else may ever be added here.
   */
  readonly timings: ScanTimings;
  /**
   * What the viewfinder should be saying, as a key the app translates.
   *
   * This is the part of the feature that was missing, and its absence is why the
   * first failure could not be diagnosed: every gate below refused in silence, so
   * «sto lavorando» and «sono rotto» looked the same to the reader and to us.
   */
  readonly status: ViewfinderStatus;
  /** One frame from the camera. Hand it straight to `BarcodeScanner`. */
  readonly onFrame: (frame: CapturedFrame) => void;
  /** A barcode turned up: drop what is in flight and stop reading. */
  readonly abandon: () => void;
  /** Start again, for a new scan. */
  readonly reset: () => void;
  /**
   * Try to get the reader again, leaving the scan alone.
   *
   * The way out of `unavailable`. Telling somebody something is broken and
   * giving them nothing to do about it is worse than saying nothing at all, and
   * this is the screen's one button for it.
   */
  readonly retryReader: () => void;
}

export function useOcrScan(options: OcrScanOptions): OcrScan {
  const { enabled, species } = options;
  const recognize = options.recognize ?? platformRecognizeText;
  const prepare = options.prepare ?? platformPrepareRecognizer;

  const [preview, setPreview] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<ScanSuggestion | null>(null);
  const [isReading, setIsReading] = useState(false);
  /*
   * The two pieces of state the viewfinder is drawn from. Both are set on frames
   * that arrive four times a second, and both are set to the **same value** on
   * almost all of them — which costs nothing: React compares with `Object.is` and
   * a set that does not change the value does not re-render. That is what lets
   * the status be real state while the machine below it stays in refs.
   */
  const [verdict, setVerdict] = useState<FrameVerdict | null>(null);
  const [reader, setReader] = useState<ReaderPhase>("unknown");
  /**
   * The last burst was read and gave nothing usable.
   *
   * State and not a ref, because it is a sentence on the screen: «non riesco a
   * leggere, avvicinati», which is a different thing from «tieni fermo» and was,
   * until now, impossible for this screen to say.
   */
  const [illegible, setIllegible] = useState(false);
  /**
   * The durations, as state: they are shown on the screen.
   *
   * Set at most three times per burst — once when the engine arrives and once
   * per reading — and never on an ordinary frame, so the re-render per frame
   * that this hook is careful to avoid stays avoided.
   */
  const [timings, setTimings] = useState<ScanTimings>(noTimings);

  const [refineScanText] = useRefineScanTextMutation();

  /*
   * Everything below is a ref and not state on purpose: it is the memory of a
   * machine driven by frames, and changing it must not draw anything. A frame
   * arrives four times a second, and a re-render per frame under a live camera
   * is the one performance mistake this screen cannot afford.
   */
  const stillness = useRef<StillnessState>(initialStillness);
  /** The last reading we actually paid to refine. See `textGate.ts`. */
  const lastSent = useRef<string | null>(null);
  /** A reading or refinement is in flight: frames arriving now are dropped. */
  const busy = useRef(false);
  /** The barcode won, or the refinement refused. Either way, we are done. */
  const stopped = useRef(false);
  /** Abandons the reading in flight when the barcode wins. */
  const abortion = useRef<AbortController | null>(null);
  /** False after unmount, so a late answer never sets state on a dead hook. */
  const mounted = useRef(true);
  /**
   * The frames of the burst being collected, or `null` between bursts.
   *
   * A ref and not state for the usual reason — it changes on every frame — and
   * mutated in place rather than replaced, because a burst is a bucket and not a
   * value anybody renders.
   */
  const burst = useRef<{
    readonly startedAt: number;
    readonly pictures: CapturedPicture[];
  } | null>(null);
  /**
   * The same thing `reader` holds, kept in a ref too.
   *
   * Not a duplicate for its own sake: the frame handler reads it inside a
   * callback that must not change identity on every render — `BarcodeScanner`
   * lists its frame callback among an effect's dependencies, and a new identity
   * tears the camera down and opens it again.
   */
  const readerPhase = useRef<ReaderPhase>("unknown");
  /**
   * `enabled`, in a ref, so that `onFrame` never changes identity.
   *
   * **This is a camera that stays open.** `BarcodeScanner` lists its frame
   * callback among an effect's dependencies, so a new identity tears the camera
   * down and opens another one. `enabled` is `capabilities.textRefinement`,
   * which arrives from the server a moment **after** the screen appears: it
   * flips from false to true on the first render after the answer, and the
   * camera was being restarted at exactly that instant, on every single scan.
   * On WebKit the interrupted `play()` rejects and the screen concluded the
   * camera was unavailable.
   */
  const isEnabled = useRef(enabled);

  useEffect(() => {
    isEnabled.current = enabled;
  }, [enabled]);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      abortion.current?.abort();
    };
  }, []);

  const abandon = useCallback(() => {
    stopped.current = true;
    abortion.current?.abort();
    abortion.current = null;
    busy.current = false;
    burst.current = null;
    // Whatever was on the way is no longer wanted, and neither is what is on
    // screen: the code is the answer now.
    setPreview(null);
    setSuggestion(null);
    setIsReading(false);
    setVerdict(null);
    setIllegible(false);
  }, []);

  /**
   * Another go at the reader, and nothing else.
   *
   * Deliberately not `reset`. When the engine did not come, the barcode scan
   * underneath is still running and may be about to succeed: throwing it away to
   * retry a download would take something working away from somebody in order to
   * retry something that was not. So this clears only the reader and the stop it
   * caused — the stillness, the last text sent and whatever the camera is doing
   * are left exactly as they are.
   */
  const retryReader = useCallback(() => {
    readerPhase.current = "unknown";
    stopped.current = false;
    busy.current = false;
    burst.current = null;
    abortion.current?.abort();
    abortion.current = null;
    setReader("unknown");
    setIsReading(false);
  }, []);

  const reset = useCallback(() => {
    stopped.current = false;
    busy.current = false;
    stillness.current = initialStillness;
    lastSent.current = null;
    readerPhase.current = "unknown";
    burst.current = null;
    abortion.current?.abort();
    abortion.current = null;
    setPreview(null);
    setSuggestion(null);
    setIsReading(false);
    setVerdict(null);
    setIllegible(false);
    // A reader that failed to load gets another chance on the next scan: the
    // first attempt may simply have been made with the network out.
    setReader("unknown");
  }, []);

  /**
   * Reads a burst and, at most once, pays to have the result tidied.
   *
   * The order of the three steps is the economy of the whole feature: score the
   * frames (free, arithmetic on sixty-four hundred numbers), read the best two
   * (free, on the device, slow), send **one** merged text (not free).
   */
  const runBurst = useCallback(
    (pictures: readonly CapturedPicture[]) => {
      const controller = new AbortController();
      abortion.current = controller;
      busy.current = true;
      setIsReading(true);

      void (async () => {
        /*
         * The reader is fetched here and not on mount, and that is deliberate:
         * on the web it is a WebAssembly engine and an Italian dictionary, and a
         * reader who opens this screen and waves the phone about should download
         * neither. The first burst worth reading is the first moment it is worth
         * paying for.
         */
        if (readerPhase.current === "unknown") {
          readerPhase.current = "preparing";
          setReader("preparing");
          const askedAt = Date.now();
          const settled = await awaitWithin(prepare(controller.signal), {
            deadlineMs: PREPARE_DEADLINE_MS,
            slowAfterMs: PREPARE_SLOW_MS,
            onSlow: () => {
              // Only while it is still the thing being waited for: the engine
              // may have arrived in the meantime, and «ci sto mettendo tanto»
              // after it is ready would be a line about nothing.
              if (!mounted.current) return;
              if (readerPhase.current !== "preparing") return;
              readerPhase.current = "preparing_slowly";
              setReader("preparing_slowly");
            },
            signal: controller.signal,
          });
          const prepareTook = Date.now() - askedAt;
          if (controller.signal.aborted || !mounted.current) return;
          setTimings((before) => withPrepare(before, prepareTook));
          // Nothing came back in thirty seconds: from here on it is the same
          // situation as an engine that refused, and it gets the same word and
          // the same way out.
          const readiness = settled.done ? settled.value : "unavailable";
          readerPhase.current = readiness;
          setReader(readiness);
          if (readiness !== "ready") {
            // `absent` says nothing on the screen, `unavailable` says so out
            // loud; either way there is nothing more to read, and going on would
            // repeat the same failure four times a second.
            stopped.current = true;
            busy.current = false;
            setIsReading(false);
            return;
          }
        }

        // Scored once each, then ordered: calling the measure from inside a
        // comparator would compute it a dozen times per frame for nothing.
        const best = pictures
          .map((picture) => ({ picture, focus: sharpnessOf(picture.detail) }))
          .sort((left, right) => right.focus - left.focus)
          .slice(0, READINGS_PER_BURST)
          .map((scored) => scored.picture);

        const readings: Reading[] = [];
        for (const picture of best) {
          // Sequential and not in parallel: two recognitions at once on a phone
          // contend for the same core and both come back later than either would
          // alone, and the abort below would have nothing to stop in between.
          const startedAt = Date.now();
          const settled = await awaitWithin(
            recognize(picture.imageUri, controller.signal),
            { deadlineMs: READ_DEADLINE_MS, signal: controller.signal },
          );
          const readTook = Date.now() - startedAt;
          if (controller.signal.aborted || !mounted.current) return;
          // Counted before anything is decided about it: a reading the deadline
          // cut off is time the reader spent all the same, and it is the one
          // number that tells «slow» from «never finishes».
          setTimings((before) => withRead(before, readTook, !settled.done));
          if (!settled.done) {
            /*
             * The engine is there and is not answering. That is not «no text in
             * this frame» — it is a reader this device cannot use right now, and
             * it gets the same word and the same way out as one that never
             * loaded. Going round again would hang the next burst too.
             */
            readerPhase.current = "unavailable";
            setReader("unavailable");
            stopped.current = true;
            busy.current = false;
            setIsReading(false);

            return;
          }
          if (settled.value !== null) readings.push(settled.value);
        }

        const merged = mergeReadings(readings);
        // «Rich enough to name a product at all», asked of the merged text on its
        // own. Separating it from «new» is what lets the two outcomes be told
        // apart: one is something the reader can fix by coming closer, the other
        // is us already having the answer.
        const isRichEnough = isWorthRefining(merged.text, null);

        if (!isRichEnough || !isWorthRefining(merged.text, lastSent.current)) {
          busy.current = false;
          setIsReading(false);
          // Only the poor reading is worth a word on screen. «The same box
          // again» is not a failure and must not look like one.
          setIllegible(!isRichEnough);

          return;
        }

        lastSent.current = merged.text;

        const result = await refineScanText({
          refineScanTextRequest: {
            text: merged.text,
            ...(species === undefined ? {} : { species }),
          },
        });

        if (controller.signal.aborted || !mounted.current) return;

        busy.current = false;
        setIsReading(false);

        if ("error" in result) {
          // Whitelisted where it is expected, and silent either way: nobody
          // asked for this, so nobody is told it did not happen. One refusal is
          // enough to stop — a server that cannot refine will not start to.
          stopped.current = true;
          return;
        }

        setPreview(result.data.text);
        setSuggestion(
          result.data.brand === null && result.data.name === null
            ? null
            : { brand: result.data.brand, name: result.data.name },
        );
      })();
    },
    [prepare, recognize, refineScanText, species],
  );

  const onFrame = useCallback(
    (frame: CapturedFrame) => {
      if (!isEnabled.current || stopped.current || busy.current) return;

      const step = observeFrame(stillness.current, {
        luma: frame.luma,
        at: Date.now(),
      });
      stillness.current = step.state;
      // Said before anything else is decided: «troppo buio» and «tieni fermo» are
      // the two lines a reader needs most, and they belong to the frames that are
      // refused — which, in the failure this was written for, was all of them.
      setVerdict(step.verdict);
      // The framing has moved on, so the last burst's verdict is about a pack we
      // are no longer looking at.
      if (step.verdict !== "still") setIllegible(false);

      const open = burst.current;
      if (open !== null) {
        const picture = frame.capture();
        if (picture !== null) open.pictures.push(picture);
        if (
          open.pictures.length >= BURST_FRAMES ||
          Date.now() - open.startedAt >= BURST_WINDOW_MS
        ) {
          burst.current = null;
          runBurst(open.pictures);
        }

        return;
      }

      if (!step.shouldRead) return;

      // The one frame in twenty that opens a burst. Serialising costs real time,
      // so it happens here and on the handful behind it, never on the rest.
      const picture = frame.capture();
      if (picture === null) return;
      setIllegible(false);
      burst.current = { startedAt: Date.now(), pictures: [picture] };
    },
    [runBurst],
  );

  const status = viewfinderStatus({
    enabled,
    reader,
    isReading,
    frame: verdict,
    illegible,
  });

  return {
    preview,
    suggestion,
    isReading,
    timings,
    status,
    onFrame,
    abandon,
    reset,
    retryReader,
  };
}

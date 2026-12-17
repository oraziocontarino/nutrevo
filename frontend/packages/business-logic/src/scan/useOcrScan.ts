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
 * The debounce is in rule 2 and it is a **trailing** one: the frame that is read
 * is the one at the *end* of the still window, never the one that started it.
 * That is not a detail. The first frames of a still run are the blurriest —
 * the hand is still settling — and a leading debounce would reliably buy the
 * worst reading of every burst.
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
import { isWorthRefining } from "./textGate.js";
import {
  prepareRecognizer as platformPrepareRecognizer,
  recognizeText as platformRecognizeText,
} from "./ocr.js";
import type { PrepareRecognizer, RecognizeText } from "./ocrContract.js";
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
export interface CapturedFrame {
  /** Renders the full frame for the recogniser. Call it only while handling this frame. */
  readonly capture: () => string | null;
  /** An 8×8 grey thumbnail, 64 values from 0 to 255. */
  readonly luma: Luma;
}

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
   * The same thing `reader` holds, kept in a ref too.
   *
   * Not a duplicate for its own sake: the frame handler reads it inside a
   * callback that must not change identity on every render — `BarcodeScanner`
   * lists its frame callback among an effect's dependencies, and a new identity
   * tears the camera down and opens it again.
   */
  const readerPhase = useRef<ReaderPhase>("unknown");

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
    // Whatever was on the way is no longer wanted, and neither is what is on
    // screen: the code is the answer now.
    setPreview(null);
    setSuggestion(null);
    setIsReading(false);
    setVerdict(null);
  }, []);

  const reset = useCallback(() => {
    stopped.current = false;
    busy.current = false;
    stillness.current = initialStillness;
    lastSent.current = null;
    readerPhase.current = "unknown";
    abortion.current?.abort();
    abortion.current = null;
    setPreview(null);
    setSuggestion(null);
    setIsReading(false);
    setVerdict(null);
    // A reader that failed to load gets another chance on the next scan: the
    // first attempt may simply have been made with the network out.
    setReader("unknown");
  }, []);

  const onFrame = useCallback(
    (frame: CapturedFrame) => {
      if (!enabled || stopped.current || busy.current) return;

      const step = observeFrame(stillness.current, {
        luma: frame.luma,
        at: Date.now(),
      });
      stillness.current = step.state;
      // Said before anything else is decided: «troppo buio» and «tieni fermo» are
      // the two lines a reader needs most, and they belong to the frames that are
      // refused — which, in the failure this was written for, was all of them.
      setVerdict(step.verdict);
      if (!step.shouldRead) return;

      // The one frame in twenty that is worth the cost of serialising.
      const imageUri = frame.capture();
      if (imageUri === null) return;

      const controller = new AbortController();
      abortion.current = controller;
      busy.current = true;
      setIsReading(true);

      void (async () => {
        /*
         * The reader is fetched here and not on mount, and that is deliberate:
         * on the web it is a WebAssembly engine and an Italian dictionary, and a
         * reader who opens this screen and waves the phone about should download
         * neither. The first frame worth reading is the first moment it is worth
         * paying for.
         */
        if (readerPhase.current === "unknown") {
          readerPhase.current = "preparing";
          setReader("preparing");
          const readiness = await prepare(controller.signal);
          if (controller.signal.aborted || !mounted.current) return;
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

        const text = await recognize(imageUri, controller.signal);

        if (controller.signal.aborted || !mounted.current) return;

        if (text === null || !isWorthRefining(text, lastSent.current)) {
          // Nothing legible, or nothing we have not already paid for. Not a
          // failure: the next still framing gets its own chance.
          busy.current = false;
          setIsReading(false);
          return;
        }

        lastSent.current = text;

        const result = await refineScanText({
          refineScanTextRequest: {
            text,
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
    [enabled, prepare, recognize, refineScanText, species],
  );

  const status = viewfinderStatus({
    enabled,
    reader,
    isReading,
    frame: verdict,
  });

  return { preview, suggestion, isReading, status, onFrame, abandon, reset };
}

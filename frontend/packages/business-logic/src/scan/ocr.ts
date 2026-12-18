/**
 * Reading the text in a frame, in a browser: `tesseract.js`, compiled to
 * WebAssembly.
 *
 * The twin of `ocr.native.ts`. Same export, same type — the one declared in
 * `ocrContract.ts` and imported by both — so no caller knows there are two files.
 * Vite resolves this one; Metro takes the other.
 *
 * ## Loaded only when it is needed, and never before
 *
 * The main web bundle is already near a megabyte, and `tesseract.js` arrives with
 * a wasm core **and** its language data behind it. So the import is dynamic and
 * happens on the first frame that is actually worth reading — which, thanks to
 * the frame gate, is a frame somebody deliberately held a camera still on. A
 * reader who never opens the scanning screen downloads none of it; a reader who
 * opens it and waves the phone around downloads none of it either. It is the same
 * shape as `apps/web/src/platform/barcodeDetector.ts`, which loads its decoder
 * only where the browser has none.
 *
 * The worker is built once and kept: creating one per frame would spend more time
 * starting an engine than reading with it.
 *
 * ## Italian, and only Italian
 *
 * One language pack, because a pet food label sold here prints its brand in Latin
 * letters and its name in Italian, and every extra pack is another download for a
 * gain nobody measured.
 *
 * ## The engine is ours, and comes from our own origin
 *
 * **This is the part that was broken and is the likeliest reason nothing ever
 * happened for the reader who reported it.** By default `tesseract.js` fetches
 * three things from `cdn.jsdelivr.net` the first time it is used: its worker
 * script, its WebAssembly core, and the Italian dictionary. Three third-party
 * requests, on a page whose camera is already open, from a browser that may well
 * refuse them — Brave on iOS has its shields on out of the box — and from a shop
 * with one bar of signal. A refused request rejects and can be reported; a
 * **blocked** one neither resolves nor rejects, and the screen simply waits.
 *
 * So all three are served by us. They are ordinary bundler assets: `?url`
 * imports resolved out of `node_modules`, copied into the build by Vite, hashed,
 * cached for ever and never hand-copied — a file copied by hand is a file that
 * one day no longer matches the library it came from. The CDN, the browser's
 * shields and the open internet all stop being variables, and the reading works
 * **offline**, which for somebody standing in a shop is the point.
 *
 * Provenance and licence, because hosting somebody's work means saying whose.
 * All three are installed packages with pinned versions, not downloads:
 *
 *  - `tesseract.js` 7.0.0 — **Apache-2.0** — the worker script;
 *  - `tesseract.js-core` 7.0.0 — **Apache-2.0** — the WebAssembly build of
 *    Tesseract itself, three variants of it (see the plugin for which and why);
 *  - `@tesseract.js-data/ita` 1.0.0 — **MIT** — the `tessdata_best` Italian
 *    model, from the Tesseract project.
 *
 * What a reader downloads the first time: one core (3.7 MB) plus the model
 * (1.6 MB) plus the worker (0.1 MB) — about **5.4 MB**, once, then cached by the
 * browser like any other asset of ours. What the deployment carries is larger,
 * because all three cores ship so that the right one can be chosen: about
 * **12.8 MB**. The difference is ours to pay and costs the reader nothing.
 *
 * ## Nothing leaves the device
 *
 * Everything in this file runs in the page. The frame is read where it was taken,
 * and only the text it produced is ever sent anywhere.
 */
import type {
  PrepareRecognizer,
  RecognizedWord,
  RecognizeText,
  StopRecognizer,
} from "./ocrContract.js";

/** The language pack asked for. See the note above. */
const LANGUAGE = "ita";

/**
 * The engine, as this file holds it.
 *
 * Typed from `tesseract.js` itself rather than described again here: a hand
 * written shape of somebody else's API is a second source of truth that stops
 * being true at their next release, and the compiler would not notice.
 */
type Recognizer = Awaited<
  ReturnType<typeof import("tesseract.js").createWorker>
>;

/**
 * Where **our** copies of the engine are served from.
 *
 * Three paths under one prefix, and they are fixed rather than hashed on
 * purpose: `corePath` and `langPath` are **directories** that the library
 * appends a filename to — it picks the WebAssembly build that matches the
 * browser's SIMD support, and the model file that matches the language — so a
 * bundler's hashed filename has nothing to point at.
 *
 * The files get there from `node_modules`, copied into the build by the
 * `tesseract-assets` plugin in `apps/web/vite.config.ts` and served from
 * `node_modules` in development by the same plugin. Nothing is copied by hand:
 * a file copied by hand is a file that one day no longer matches the library it
 * came from, and the failure would be a worker that loads and then cannot run.
 *
 * The prefix is written here and in that plugin, which is two places, and the
 * two are held together by an end-to-end test that asks the server for each of
 * these paths on both engines (`tesseractAssets.e2e.ts`). A typo here would
 * otherwise show up as «the reader did not load», which is the one symptom this
 * whole change exists to remove.
 */
const ASSET_BASE = "/tesseract";

let worker: Promise<Recognizer> | null = null;

/**
 * The engine, started at most once.
 *
 * A failure to load is remembered as «not loaded» rather than as a permanent
 * refusal: the first attempt may have been made offline, and the next still frame
 * is a perfectly good moment to try again.
 */
function engine(): Promise<Recognizer> {
  const started: Promise<Recognizer> =
    worker ??
    import("tesseract.js")
      .then(async (module) =>
        module.createWorker(LANGUAGE, undefined, {
          workerPath: `${ASSET_BASE}/worker.min.js`,
          corePath: `${ASSET_BASE}/core`,
          langPath: `${ASSET_BASE}/lang`,
        }),
      )
      .catch((reason: unknown) => {
        // Forgotten rather than remembered as broken: the first attempt may have
        // been made offline, and the next still frame is a fine moment to retry.
        worker = null;
        throw reason instanceof Error ? reason : new Error(String(reason));
      });
  worker = started;

  return started;
}

/**
 * Starts the engine, and says whether it came.
 *
 * **This is the function whose absence was a defect.** Before it, a failed
 * download was caught inside `recognizeText`, turned into `null`, and `null` in
 * this contract means «no legible text in this frame» — an ordinary thing that
 * happens on most frames. So a reader with no network, or a blocked CDN, got
 * exactly the same behaviour as a reader pointing a camera at a wall: the gate
 * opened, the engine failed, the frame came back empty, and the screen said
 * nothing. For as long as they kept aiming.
 *
 * Here the failure has somewhere to go. It is still not an exception — the caller
 * is a frame loop — but it is an answer the viewfinder can show.
 */
export const prepareRecognizer: PrepareRecognizer = async (signal) => {
  if (signal?.aborted ?? false) return "unavailable";
  try {
    await engine();

    return "ready";
  } catch {
    // Forgotten rather than remembered as broken, exactly as `engine` arranges:
    // the first attempt may have been made offline, and a later still frame is a
    // fine moment to try again.
    return "unavailable";
  }
};

/**
 * The words out of a page, with the confidence `tesseract` attached to each.
 *
 * The engine hands back a tree — blocks, then paragraphs, then lines, then words
 * — and only the leaves carry a confidence. `blocks` is `null` when the page
 * output was turned off, which it is not here; the guard is there because the
 * type says it can be and a reading with no words is a reading, not a crash.
 */
function wordsOf(page: {
  readonly blocks:
    | readonly {
        readonly paragraphs: readonly {
          readonly lines: readonly {
            readonly words: readonly {
              readonly text: string;
              readonly confidence: number;
            }[];
          }[];
        }[];
      }[]
    | null;
}): readonly RecognizedWord[] {
  const words: RecognizedWord[] = [];
  for (const block of page.blocks ?? []) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        for (const word of line.words) {
          const text = word.text.trim();
          if (text.length === 0) continue;
          words.push({ text, confidence: word.confidence });
        }
      }
    }
  }

  return words;
}

/**
 * Reads the text in one frame, or answers `null`.
 *
 * Never rejects: a camera pointed at the world mostly sees things with no text on
 * them, and that is the ordinary case rather than a failure. A reader that threw
 * on every unreadable frame would force a `try` around every frame, and that
 * `try` would swallow the real failures along with the ordinary ones.
 *
 * The words come back with it, and that is what lets a burst be merged: two
 * frames of the same pack disagree about most of what they saw, and the
 * confidences are the only evidence available for settling the argument.
 */
export const recognizeText: RecognizeText = async (imageUri, signal) => {
  if (signal?.aborted ?? false) return null;

  try {
    const recognizer = await engine();
    // The barcode may have won while the engine was starting, which on the very
    // first frame is the slowest moment there is.
    if (signal?.aborted ?? false) return null;

    const result = await recognizer.recognize(imageUri);
    if (signal?.aborted ?? false) return null;

    const text = result.data.text.trim();
    if (text.length === 0) return null;

    return { text, words: wordsOf(result.data) };
  } catch {
    return null;
  }
};

/**
 * Stops the engine and frees the worker.
 *
 * Called when the scanner closes: a wasm worker left running is a defect nobody
 * sees on their own machine and everybody feels on a phone.
 */
export const stopRecognizer: StopRecognizer = async () => {
  const started = worker;
  if (started === null) return;
  worker = null;
  try {
    await (await started).terminate();
  } catch {
    // A worker that will not stop is nothing the reader can act on.
  }
};

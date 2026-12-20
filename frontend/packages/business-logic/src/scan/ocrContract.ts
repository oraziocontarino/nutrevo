/**
 * The one declaration of what «read the text in this frame» means.
 *
 * Reading text off a picture is the single thing in this feature that a browser
 * and a phone genuinely cannot do the same way: `tesseract.js` compiled to
 * WebAssembly on one side, the platform's own recogniser on the other. Everything
 * else — when a frame is worth collecting, how the five-second sweep is cut into
 * buckets, when a reading is worth refining, how sure the model has to be, what
 * happens when a barcode turns up — is shared logic in one file that does not
 * know which of the two answered.
 *
 * So the difference changes **the file and not the signature**: `ocr.ts` and
 * `ocr.native.ts` both export `recognizeText` with the type declared here, Metro
 * resolves `.native.ts` on iOS and Android, Vite takes the other, and the caller
 * writes `import { recognizeText } from "./ocr.js"` and never learns there were
 * two (CLAUDE.md, «Regole che non si discutono»).
 *
 * **The type lives here and is imported by both**, never copied into the top of
 * each. Two copies of a signature agree until the first change, and no test
 * notices when they stop, because each implementation passes against its own
 * copy. `ocrParity.test.ts` holds both to this file.
 */

/**
 * One word a recogniser believes it read, and how much it believes it.
 *
 * `confidence` is 0 to 100, which is `tesseract`'s own scale and ML Kit's after
 * the trivial rescale: it is **reported**, never invented, and a platform that
 * genuinely cannot say reports 0 rather than a flattering guess.
 *
 * The confidence is here because a burst of frames is only worth taking if the
 * readings can be weighed against each other. Without it `mergeReadings.ts` could
 * do nothing better than take the longest one.
 */
export interface RecognizedWord {
  readonly text: string;
  /** 0 to 100, as the platform's recogniser reports it. */
  readonly confidence: number;
}

/**
 * What one frame came back with.
 *
 * `text` is the whole reading as the recogniser laid it out, newlines and all,
 * and is what a human would be shown. `words` is the same reading taken apart,
 * and is what the merge works on. Both, rather than one derived from the other,
 * because the layout is the recogniser's and splitting it back up would be us
 * guessing where it put its line breaks.
 */
export interface Reading {
  readonly text: string;
  readonly words: readonly RecognizedWord[];
}

/**
 * Reads the text printed in one frame.
 *
 * `imageUri` is whatever the platform's camera component produced and the
 * platform's recogniser understands: a `data:` URL in the browser, a file URI on
 * the phone. It is opaque to every shared caller, and that opacity is the point —
 * the moment the shared logic looks inside it, it has a platform in it.
 *
 * Resolves to `null`, never rejects, when nothing could be read. A frame with no
 * legible text in it is the ordinary case — the reader is pointing a camera at the
 * world — and an ordinary case is not an exception. A caller that had to wrap
 * every frame in a `try` would end up swallowing the real failures with it.
 *
 * `signal` abandons a reading in flight. It matters on exactly one path and that
 * path is the rule the whole screen is built on: when a **barcode** appears the
 * optical reading loses, immediately, because a barcode is an exact datum and a
 * reading is a probable one.
 */
export type RecognizeText = (
  imageUri: string,
  signal?: AbortSignal,
) => Promise<Reading | null>;

/**
 * Whether this device has an optical reader, and whether it arrived.
 *
 * Three values and not two, because «there is none here» and «there is one and it
 * did not load» are owed different answers on the screen. A platform with no
 * reader is not broken and the viewfinder says nothing about it; a reader that was
 * asked for and did not come is a wait that will never end, and a reader standing
 * in front of a tin is entitled to be told so.
 */
export type ReaderReadiness = "ready" | "absent" | "unavailable";

/**
 * Gets the reader ready, and says whether it is there.
 *
 * It exists because the web reader is **a download**: `tesseract.js` fetches a
 * WebAssembly engine and an Italian dictionary the first time a frame is worth
 * reading. Until this call answers, the honest thing on the screen is «sto
 * preparando il lettore» — and if it answers `unavailable`, the honest thing is to
 * say that and stop, rather than to go on refusing frames in silence, which is
 * what this feature did on the day it was first reported.
 *
 * Calling it twice is free: each implementation holds what it built.
 *
 * Like `recognizeText`, it never rejects. A failure is an answer here
 * (`unavailable`), not an exception, for the same reason: the caller is a frame
 * loop, and a frame loop wrapped in `try` swallows everything.
 */
export type PrepareRecognizer = (
  signal?: AbortSignal,
) => Promise<ReaderReadiness>;

/**
 * Releases whatever the recogniser is holding, and is safe to call when it is
 * holding nothing.
 *
 * It exists in the shared type and not only on the web, even though today only
 * the web has something to release — a WebAssembly worker left running is a
 * defect you never notice on your own machine and always feel on a phone. Putting
 * it here is the rule of this project applied honestly: the shared caller must be
 * able to say «I am done with the camera» without knowing which implementation is
 * listening, and the platform that has nothing to do answers by doing nothing.
 */
export type StopRecognizer = () => Promise<void>;

/**
 * What each of the two files has to export. Used by the parity test to hold them
 * to the same shape, and by nothing at runtime.
 */
export interface OcrImplementation {
  readonly prepareRecognizer: PrepareRecognizer;
  readonly recognizeText: RecognizeText;
  readonly stopRecognizer: StopRecognizer;
}

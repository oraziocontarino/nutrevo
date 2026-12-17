/**
 * The one declaration of what «read the text in this frame» means.
 *
 * Reading text off a picture is the single thing in this feature that a browser
 * and a phone genuinely cannot do the same way: `tesseract.js` compiled to
 * WebAssembly on one side, the platform's own recogniser on the other. Everything
 * else — when a frame is still enough to read, how long the framing must hold,
 * when a reading is worth refining, how sure the model has to be, what happens
 * when a barcode turns up — is shared logic in one file that does not know which
 * of the two answered.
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
) => Promise<string | null>;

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
  readonly recognizeText: RecognizeText;
  readonly stopRecognizer: StopRecognizer;
}

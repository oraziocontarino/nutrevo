/**
 * Reading the text in a frame, on iOS and Android.
 *
 * The twin of `ocr.ts`. Same exports, same types — the ones declared in
 * `ocrContract.ts` and imported by both — so no caller knows there are two files.
 * Metro resolves this one for a phone, Vite takes the other.
 *
 * ## NOT CONNECTED YET, AND DELIBERATELY SO
 *
 * `recognizeText` below answers `null` for every frame, which the shared logic
 * already treats as «nothing legible here»: the scanning screen keeps working on
 * both platforms, the barcode path is untouched, and the phone simply never
 * offers a reading. Nothing pretends to work.
 *
 * It is a stub and not an implementation because the recogniser needs native code
 * that is not in this repository yet. `expo-camera` reads barcodes and not text,
 * and Expo publishes no OCR module, so on a phone the text has to come from
 * outside the managed flow — which is the whole reason this project is moving to
 * a development build. Until `expo prebuild` has been run and the dependency
 * installed, importing the recogniser here would break the typecheck for
 * everybody, so this file imports nothing.
 *
 * ## What goes here, and why that one
 *
 * **ML Kit text recognition** (`@react-native-ml-kit/text-recognition`), on both
 * platforms. Three reasons, in the order they matter:
 *
 *  - it runs **on the device**, so the privacy promise of this feature — no frame
 *    of anybody's home ever leaves the phone — survives the implementation;
 *  - it is **free and offline**, with no per-call cost and no second provider to
 *    keep a key for;
 *  - it is the recogniser the platforms themselves use, so its Latin-script
 *    accuracy on a curved, shiny pack is as good as anything we could reach.
 *
 * Against the alternatives: a cloud OCR would send the frames and cost money,
 * `tesseract.js` is a WebAssembly build meant for a browser and a page, and the
 * vision-camera frame-processor route brings a second camera stack alongside
 * `expo-camera`, which already owns the camera in `BarcodeScanner`.
 *
 * **It is not verified.** Nobody has run it here: the dependency is not
 * installed, the prebuild has not happened, and its compatibility with the New
 * Architecture — the very reason for the move — has not been checked on a device.
 * Treat the choice as a recommendation with its reasons written down, not as a
 * decision that has been tested.
 *
 * ## When it is connected
 *
 * Only the body of `recognizeText` changes: take `imageUri`, hand it to the
 * recogniser, and answer a `Reading` — its joined text, plus one `RecognizedWord`
 * per word with the recogniser's own confidence on the 0–100 scale. ML Kit
 * reports a per-element confidence, so nothing has to be invented; where a
 * platform genuinely cannot say, the honest value is 0 and the merge simply
 * leans on agreement instead. `null` when there is nothing.
 *
 * The signature, the callers and every test above this file stay exactly as they
 * are — which is the point of the file pair.
 */
import type {
  PrepareRecognizer,
  RecognizeText,
  StopRecognizer,
} from "./ocrContract.js";

/**
 * `absent`, and that word is chosen carefully.
 *
 * Not `unavailable`: nothing here was asked for and failed. There is no reader on
 * this platform yet, so the viewfinder says nothing at all about reading — the
 * barcode path is whole without it, and a line apologising for a feature that was
 * never promised is us telling the reader about our own plans.
 *
 * On the day ML Kit is wired in, this returns `ready` and nothing above it
 * changes.
 */
export const prepareRecognizer: PrepareRecognizer = async () => "absent";

/**
 * Always `null`, for now: see the note above.
 *
 * `null` is not a failure in this contract — it is «no legible text in this
 * frame» — so the shared logic needs no special case for a phone that cannot read
 * yet, and will need no change at all on the day it can.
 */
export const recognizeText: RecognizeText = async () => null;

/** Nothing is held, so nothing is released. */
export const stopRecognizer: StopRecognizer = async () => {
  // Intentionally empty: the recogniser is not started yet.
};

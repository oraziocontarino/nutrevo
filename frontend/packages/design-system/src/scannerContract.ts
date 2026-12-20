/**
 * The one declaration of what a `BarcodeScanner` is, for both platforms.
 *
 * `BarcodeScanner` is the component whose platform difference reaches the
 * implementation: `expo-camera` on the phone, `BarcodeDetector` over a `<video>`
 * in the browser. The machinery has to differ. **The signature must not**, and
 * until now it was written out twice — once at the top of each file — which is
 * precisely the arrangement that drifts: a prop added on one side keeps
 * compiling on the other, each file's own typecheck is happy, and the two
 * components stop being one component without anybody being told.
 *
 * So the props live here, in a third file both import, and `mobile/parity.test.ts`
 * holds the two entry points to the same exported names (CLAUDE.md, «Una
 * differenza di piattaforma non cambia la firma, cambia il file»).
 *
 * This file imports nothing. It is types only, so neither React Native nor the
 * DOM comes anywhere near it, and either platform can read it.
 */

/**
 * One frame of the camera, reduced to the two things the shared logic can use.
 *
 * **Never pixels, and never a picture.** A platform hands over an `imageUri`
 * that its own text recogniser understands — a `data:` URL in a browser, a file
 * URI on a phone — plus a very coarse grey thumbnail. Everything above this
 * treats the URI as opaque, which is what lets one piece of logic serve both.
 */
/**
 * The side of the grey grid that travels with a capture, for the focus score.
 *
 * Declared here and not in the business logic because the **platform** has to
 * draw it: it is pixels, and pixels never cross this boundary. The shared side
 * imports the same constant from `@nutrevo/business-logic`'s `sharpness.ts`, and
 * the two are held together by `scannerParity.test.ts` — a grid drawn at one
 * size and read at another would be scored as noise and the burst would pick its
 * frames at random, silently.
 */
export const CAPTURE_DETAIL_SIDE = 64;

/** One picture, cropped to the window and ready for this platform's recogniser. */
export interface CapturedPicture {
  /**
   * The crop, rendered as something this platform's text recogniser reads — a
   * `data:` URL in a browser, a file URI on a phone.
   *
   * **The crop, and not the frame.** We draw a window and tell the reader to put
   * the label in it; handing a recogniser the whole scene afterwards — table,
   * hands, shelf — is a promise we made and then broke ourselves, and it is the
   * reason the first version of this feature read nothing useful off anything.
   */
  readonly imageUri: string;
  /**
   * A grey grid of the **same crop**, `CAPTURE_DETAIL_SIDE` square, row by row.
   *
   * It is not the thumbnail below and could not be: at 8×8 every edge in the
   * picture has already been averaged away, and edges are the entire difference
   * between a frame in focus and one that is not.
   */
  readonly detail: readonly number[];
}

/**
 * Where the crop actually landed, in numbers, for the diagnostics panel.
 *
 * The arithmetic of `viewfinderCrop` is right and is tested. What cannot be
 * tested from here are its **inputs**: `videoWidth × videoHeight` is the size
 * the sensor declares and not the one anybody sees, and a phone held upright
 * whose stream announces itself landscape produces a crop that is legitimate
 * and wrong. So the numbers travel, and a reader can photograph them.
 *
 * Declared again in `@nutrevo/business-logic` (`diagnostics.ts`), exactly as
 * `CapturedPicture` is: the two packages may not import one another, and the
 * application is where the two shapes meet, so one that drifts stops its
 * typecheck.
 */
export interface ScanGeometry {
  readonly videoWidth: number;
  readonly videoHeight: number;
  readonly elementWidth: number;
  readonly elementHeight: number;
  readonly remPx: number;
  readonly cropX: number;
  readonly cropY: number;
  readonly cropWidth: number;
  readonly cropHeight: number;
  readonly canvasWidth: number;
  readonly canvasHeight: number;
}

/**
 * One frame of the camera, reduced to the two things the shared logic can use.
 *
 * **Never pixels, and never a picture.** A platform hands over an `imageUri`
 * that its own text recogniser understands — a `data:` URL in a browser, a file
 * URI on a phone — plus two coarse grey grids. Everything above this treats the
 * URI as opaque, which is what lets one piece of logic serve both.
 */
export interface ScannedFrame {
  /**
   * Renders the part of the frame the reader was asked to fill — cropped to the
   * viewfinder window, treated so a recogniser can read it — or `null` when the
   * frame can no longer be produced.
   *
   * **A function and not a value, and that is the whole economy of this
   * feature.** The thumbnail below is nearly free and is computed for every
   * frame; cropping, scaling and serialising a picture is not, and it is wanted
   * on a handful of frames in the sweep — the ones kept per time bucket once the
   * frame passes the quality gate (`SCAN-SWEEP.md`: the gathering happens while
   * the reader turns the pack, and the buckets are what make the kept frames show
   * different angles). A `ScannedFrame`
   * that carried a finished picture would spend that cost four times a second,
   * under a live camera, to throw nearly all of them away.
   *
   * Valid only while the frame is being handled: the next frame overwrites what
   * it draws from. Call it, or let it go.
   */
  readonly capture: () => CapturedPicture | null;
  /**
   * An 8×8 grey thumbnail of the frame, 64 values from 0 to 255, row by row.
   *
   * Enough to answer «is this bright enough and busy enough to contain print»
   * — the sweep gate (CLAUDE.md, «la lettura del fronte è una spazzata»): under
   * the rotation protocol it deliberately does **not** ask whether the frame
   * moved, because turning the pack is the gesture and every kept frame moves.
   * Far too little to be a picture of anybody's kitchen. Fixed at 8×8 so the
   * two platforms produce the same thing and the thresholds that read it mean
   * the same on both. Deliberately **not** the grid focus is measured on: see
   * `CapturedPicture.detail`.
   */
  readonly luma: readonly number[];
  /**
   * Where the crop lands on this device, measured now.
   *
   * A function and not a value, for the same reason `capture` is one: on the
   * web it means asking the browser for a layout, and four times a second under
   * a live camera that is a cost nobody asked for. It is called **only** while
   * the diagnostics panel is open.
   *
   * Absent where the platform cannot say: the panel then reports it unknown,
   * which beats a number nobody measured.
   */
  readonly geometry?: () => ScanGeometry | null;
}

/** The props of `BarcodeScanner`, identical on web and on mobile. */
export type BarcodeScannerProps = {
  /** Called once, with the first barcode read. The scanner then stops. */
  readonly onDetected: (barcode: string) => void;
  /** Camera refused, decoding impossible, preview refused. */
  readonly onError: (error: Error) => void;
  /** The camera is asked for only while this is true. */
  readonly isActive: boolean;
  /** Accessible name of the live preview, e.g. "Inquadratura della fotocamera". */
  readonly videoLabel: string;
  /** The one line under the window, e.g. "Inquadra il codice a barre sulla confezione". */
  readonly hintLabel: string;
  /**
   * What is happening right now, over the window, e.g. "Ruota lentamente" or
   * "Troppo buio". Absent when there is nothing to report.
   *
   * It is a **second** line and not a replacement for `hintLabel`, because the
   * two say different things: the hint is what to aim at and does not change,
   * the status is what the machine is doing about it and changes constantly. The
   * component knows neither — it is handed a string and draws it, which is what
   * keeps gates, thresholds and Italian out of a design system.
   *
   * Announced politely to a screen reader, because a reader who cannot see the
   * picture is exactly the reader who most needs to be told that it is too dark.
   */
  readonly statusLabel?: string;
  /**
   * Una frase al centro dell'inquadratura, al posto del conto.
   *
   * Serve al secondo che precede il conto: «l'analisi partirà a breve». Non è
   * un comando e non è un bottone — dentro l'inquadratura non ce ne sono — ed
   * è **al centro** perché è lì che guarda chi sta inquadrando, e perché la
   * riga di stato sopra la finestra dice un'altra cosa (com'è il fotogramma).
   *
   * Letta ad alta voce, al contrario del numero: è una frase, e dice a chi non
   * vede l'immagine che l'attesa è voluta e breve.
   */
  readonly centreLabel?: string;
  /**
   * Il conto alla rovescia, grande e al centro, mentre si raccolgono i
   * fotogrammi. Assente quando non c'è nessun conto in corso.
   *
   * **Non è un comando**, e dentro l'inquadratura di comandi non ce ne sono: è
   * la cosa che dice a chi tiene la scatola quanto tempo sta perdendo, che è
   * l'unica informazione che gli manca mentre aspetta. Il componente non sa che
   * cosa scade né che cosa succede dopo — riceve una stringa e la disegna.
   *
   * `countdownHint` è la riga sotto il numero, perché un numero da solo sopra
   * un'immagine non dice che cosa ci si aspetta da chi guarda.
   */
  readonly countdownLabel?: string;
  /** La riga sotto il conto, e mai senza di quello. */
  readonly countdownHint?: string;
  /**
   * Called with a frame now and then, for whoever wants to read the printed text
   * beside the barcode. Optional: a scanner nobody passes this to captures
   * nothing at all, which is the behaviour an installation without text
   * refinement wants.
   *
   * The component decides nothing about what the frames are for. It does not
   * know what a refinement is, how often one is worth paying for, or that a
   * barcode outranks a reading — all of that is `useOcrScan` in
   * `@nutrevo/business-logic`, and a design system that knew any of it would be
   * a design system with application logic in it.
   */
  readonly onFrame?: (frame: ScannedFrame) => void;
};

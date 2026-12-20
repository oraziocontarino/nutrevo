/**
 * BarcodeScanner — the one component whose platform difference reaches the
 * implementation. Same name and same props as the mobile twin
 * (`onDetected(barcode)`, `isActive`, `videoLabel`, `hintLabel`), different
 * machinery: `expo-camera` there, `BarcodeDetector` here.
 *
 * **Inside the viewfinder there is no command.** The frame shows the picture, a
 * veil with a free window in the middle, and on that window the sweep guide —
 * `SweepGuide.tsx`, a can in outline turning under a light vertical band with
 * the arrow of its direction — plus the countdown and one short line. Nothing
 * to press: pressing «Scansiona» in the navigation was already the consent, and
 * a button over a live camera is read as part of the picture, not as a control.
 * The guide replaced the static white frame of the old protocol: a fixed square
 * teaches «hold still inside me», and on a cylinder holding still is the one
 * gesture that reads nothing (`docs/tech/SCAN-SWEEP.md`). It is decoration from
 * the geometry it draws up to: the crop stays `viewfinderWindow.ts`'s alone.
 *
 * The picture fallback is still here, as `BarcodePicturePicker`, but it is a
 * component of its own: the application offers it **outside** the frame, and only
 * to a reader whose camera cannot be used. It exists on the web alone — a phone
 * that cannot open its camera has no file picker worth offering — and that is the
 * same platform difference this file already carries.
 *
 * Safari and Firefox have no `BarcodeDetector`; the application puts a ponyfill
 * where this component looks for one before turning `isActive` on.
 *
 * The camera is asked for only when `isActive` turns true, and the stream is
 * released on unmount and whenever `isActive` turns false. A camera left on is
 * a defect that is only noticed on the user's own phone. It stays true now that
 * the camera starts by itself: the screen turns `isActive` off the moment a code
 * is read.
 *
 * **Outside a secure context there is no camera at all.** On plain http, from an
 * address that is not localhost, the browser does not expose
 * `navigator.mediaDevices`: the call would throw a bare `TypeError` and the reader
 * would be told «something went wrong». The component checks first and raises an
 * error it can be recognised by, so the application can say what to do.
 *
 * No new dependency: browser APIs only.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  BarcodeScannerProps,
  CapturedPicture,
  ScannedFrame,
} from "../scannerContract";
import { CAPTURE_DETAIL_SIDE, type ScanGeometry } from "../scannerContract";
import { viewfinderCrop, viewfinderWindowStyle } from "./viewfinderWindow";
import { FileTrigger } from "react-aria-components";
import "./BarcodeScanner.css";
import { Button } from "./Button";
import { SweepGuide } from "./SweepGuide";

type DetectedBarcode = { readonly rawValue: string };

type BarcodeDetectorLike = {
  detect(source: CanvasImageSource | Blob): Promise<readonly DetectedBarcode[]>;
};

type BarcodeDetectorConstructor = new (options?: {
  formats?: readonly string[];
}) => BarcodeDetectorLike;

/** Type guard, so no `as` is needed to reach an API the DOM lib does not know. */
const isDetectorConstructor = (
  candidate: unknown,
): candidate is BarcodeDetectorConstructor => typeof candidate === "function";

const detectorConstructor = (): BarcodeDetectorConstructor | null => {
  const candidate: unknown = Reflect.get(globalThis, "BarcodeDetector");
  return isDetectorConstructor(candidate) ? candidate : null;
};

const FORMATS = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] as const;
const POLL_INTERVAL_MS = 250;

/**
 * The picture the camera is asked for. A stream at the preview's own size is the
 * first cause of a code that «will not focus»: the digits land on too few pixels
 * for any decoder. 1920×1080 is an *ideal*, so a camera that cannot do it gives
 * what it has instead of refusing.
 */
const VIDEO_CONSTRAINTS: MediaTrackConstraints = {
  facingMode: "environment",
  width: { ideal: 1920 },
  height: { ideal: 1080 },
};

/**
 * `Error.name` of the two failures the application must word differently. They are
 * plain names and not exported symbols on purpose: the application matches on the
 * name, exactly as it already does for `NotAllowedError`.
 */
export const INSECURE_CONTEXT_ERROR = "NutrevoInsecureContextError";
export const PLAYBACK_REFUSED_ERROR = "NutrevoPlaybackRefusedError";

/** Reached through `Reflect`, because the DOM lib swears these always exist. */
const hasGetUserMedia = (): boolean => {
  const navigatorObject: unknown = Reflect.get(globalThis, "navigator");
  if (typeof navigatorObject !== "object" || navigatorObject === null) {
    return false;
  }
  const devices: unknown = Reflect.get(navigatorObject, "mediaDevices");
  if (typeof devices !== "object" || devices === null) return false;
  return typeof Reflect.get(devices, "getUserMedia") === "function";
};

/**
 * The error to raise instead of touching a camera that cannot be touched, or `null`
 * when the camera can be asked for. Exported for the test, which is the only way to
 * see this branch without serving the page over plain http from another machine.
 */
export function cameraUnavailableError(): Error | null {
  const isSecure: unknown = Reflect.get(globalThis, "isSecureContext");
  const missing = !hasGetUserMedia();
  if (isSecure !== false && !missing) return null;
  const error = new Error(
    isSecure === false
      ? "Camera unavailable: the page is not a secure context, https is required"
      : "Camera unavailable: navigator.mediaDevices.getUserMedia is missing",
  );
  error.name = INSECURE_CONTEXT_ERROR;
  return error;
}

/**
 * Whether a refused `play()` was merely superseded, rather than refused.
 *
 * **The WebKit defect, found the first day the suite ran on WebKit.** `play()`
 * returns a promise that **rejects** with `AbortError` whenever something
 * interrupts it: a new `srcObject`, an element that went away, or this very
 * effect running again because one of its callbacks changed identity. Chromium
 * is quiet about it; WebKit is not, and this component was treating every
 * rejection as «the preview will not start» and telling the reader their camera
 * was unavailable — on a stream that was alive and about to play.
 *
 * On iOS every browser is WebKit, Apple permits no other, so this was every
 * iPhone. The screen it produced is the one in the report: a scanning page that
 * gives up on itself.
 *
 * A genuine refusal — autoplay policy, a `muted` attribute that did not land in
 * time — still comes through, because that one the reader can act on.
 */
export function isSupersededPlayback(reason: unknown): boolean {
  return reason instanceof Error && reason.name === "AbortError";
}

/**
 * A track that takes constraints. `focusMode` is a real constraint of the Image
 * Capture specification that the DOM lib does not describe, so it travels through
 * a guard rather than a cast — and the whole attempt is optional by design.
 */
type ConstrainableTrack = {
  applyConstraints: (constraints: object) => Promise<void>;
};

const isConstrainableTrack = (
  candidate: unknown,
): candidate is ConstrainableTrack =>
  typeof candidate === "object" &&
  candidate !== null &&
  typeof Reflect.get(candidate, "applyConstraints") === "function";

/**
 * Ask for continuous autofocus, and never mind if the answer is no.
 *
 * Most browsers do not know `focusMode`; some throw on an unknown advanced
 * constraint, others reject the promise, others accept it and ignore it. None of
 * those is a failure the reader should ever hear about, so both the throw and the
 * rejection are swallowed here: this is a wish, not a requirement.
 */
function wishForContinuousFocus(stream: MediaStream): void {
  for (const track of stream.getVideoTracks()) {
    if (isConstrainableTrack(track)) askForFocus(track);
  }
}

/**
 * The parameter is typed as the guard's own shape and not as `MediaStreamTrack`
 * on purpose: that is what lets `focusMode` through without an `as`, since the
 * DOM lib's `MediaTrackConstraintSet` does not describe it.
 */
function askForFocus(track: ConstrainableTrack): void {
  try {
    void track
      .applyConstraints({ advanced: [{ focusMode: "continuous" }] })
      .catch(() => {
        // A browser that does not know the constraint: the preview is fine.
      });
  } catch {
    // Same thing, raised synchronously instead of rejected.
  }
}

/** Decode one picked picture. Shared by the fallback, and by nothing else. */
function decodePicture(
  files: FileList | null,
  onDetected: (barcode: string) => void,
  onError: (error: Error) => void,
): void {
  const file = files?.item(0);
  if (file === undefined || file === null) return;
  const Detector = detectorConstructor();
  if (Detector === null) {
    onError(new Error("BarcodeDetector is not available in this browser"));
    return;
  }
  const detector = new Detector({ formats: FORMATS });
  void createImageBitmap(file)
    .then(async (bitmap) => {
      try {
        const codes = await detector.detect(bitmap);
        const first = codes[0];
        if (first === undefined) {
          onError(new Error("No barcode found in the picture"));
          return;
        }
        onDetected(first.rawValue);
      } finally {
        bitmap.close();
      }
    })
    .catch((reason: unknown) => {
      onError(reason instanceof Error ? reason : new Error(String(reason)));
    });
}

/**
 * The longest side of the picture handed to a text recogniser.
 *
 * **Sixteen hundred, and the 1024 it replaces was measuring the wrong thing.**
 * That number was the longest side of the *whole frame*: a 1920-wide stream came
 * down to 1024, so every letter on the pack lost nearly half its pixels, and a
 * product name that was fourteen pixels tall in the sensor's own picture arrived
 * at the recogniser seven pixels tall, which is below anything `tesseract` can
 * read. What makes 1024 «plenty» in the abstract is an assumption that the text
 * fills the picture, and here it never did: the text filled the window, and the
 * window is a bit over three quarters of one dimension of the frame.
 *
 * Now the longest side is the **crop's**, so the same product name arrives at
 * about fifteen pixels instead of seven — twice the linear size, four times the
 * area, on a recogniser whose accuracy on small type falls off a cliff. That is
 * the entire reason this number went up rather than a wish for more detail.
 */
const CAPTURE_TARGET_SIDE = 1600;

/**
 * And how far the crop may be blown up to reach it.
 *
 * Twice, never more. Interpolating past that adds no information — the sensor
 * never recorded it — while the picture, the JPEG and the recognition all grow
 * with the square of the number. A reader standing far enough back that their
 * crop is under eight hundred pixels across needs to come closer, and the
 * viewfinder now tells them so.
 */
const MAX_UPSCALE = 2;

/**
 * JPEG quality for the crop. Higher than the 0.85 used before.
 *
 * The compression artefacts of a JPEG cluster exactly where the contrast is
 * steepest, which after the stretch below is every letter edge in the picture —
 * the one place a recogniser is looking. At this size the file is nobody's
 * problem: it never leaves the device.
 */
const CAPTURE_QUALITY = 0.92;

/** The side of the grey thumbnail. 8, as `ScannedFrame` promises. */
const THUMBNAIL_SIDE = 8;

/**
 * Luma out of RGB, in the proportions the eye actually uses.
 *
 * Rec. 601, the same weights every image library uses for grey. A plain average
 * of the channels would call a saturated blue as bright as a pale yellow, and a
 * frame gate reading those numbers would mistake a coloured pack for a dark one.
 */
function lumaOf(red: number, green: number, blue: number): number {
  return 0.299 * red + 0.587 * green + 0.114 * blue;
}

/**
 * The 8×8 grey thumbnail of a video frame.
 *
 * Drawn by the browser, which does the downscale on the GPU: this is why the
 * frame gate can afford to look at every frame. `null` when the canvas refuses a
 * context, which some privacy settings do.
 */
function thumbnailOf(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): readonly number[] | null {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) return null;

  canvas.width = THUMBNAIL_SIDE;
  canvas.height = THUMBNAIL_SIDE;
  context.drawImage(video, 0, 0, THUMBNAIL_SIDE, THUMBNAIL_SIDE);

  const { data } = context.getImageData(0, 0, THUMBNAIL_SIDE, THUMBNAIL_SIDE);
  const values: number[] = [];
  for (let at = 0; at < data.length; at += 4) {
    values.push(lumaOf(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0));
  }

  return values;
}

/** What one rem is worth on this page, so the window's cap can be applied. */
function rootFontSize(): number {
  const root = globalThis.document.documentElement;
  const size = Number.parseFloat(
    globalThis.getComputedStyle(root).fontSize || "16",
  );

  return Number.isFinite(size) && size > 0 ? size : 16;
}

/**
 * Grey, in place — and the grid the focus score reads.
 *
 * **Grey, and deliberately nothing else.** The first version of this change also
 * stretched the contrast and then thresholded it adaptively (Sauvola), on the
 * reasoning that a glossy tin under a ceiling light arrives with its whole label
 * squeezed into a third of the available range. The bench in
 * `business-logic/src/scan/capturePipeline.test.ts` measured all three over the
 * same frames and said the opposite, clearly: an enlarged crop with no treatment
 * recovered **14** packs of 24, the contrast stretch **11**, Sauvola **10** —
 * against **1** for the whole frame shrunk to 1024, which is what shipped.
 *
 * The reason is not mysterious once it is measured. `tesseract` binarises for
 * itself, locally, before it reads anything; so does any recogniser worth
 * swapping it for. Stretching the range first throws away levels it was going to
 * use, and thresholding first takes the decision out of its hands with less
 * information than it has. **The crop and the enlargement are the whole gain.**
 *
 * Greyscaling stays, and is the one treatment that is not a guess: the
 * recogniser works in luminance regardless, Rec. 601 is the conversion it would
 * do, and doing it here lets the JPEG spend its bits on the letters instead of
 * on chroma nobody reads.
 */
function greyAndMeasure(
  image: ImageData,
  width: number,
  height: number,
): readonly number[] {
  const { data } = image;
  const detail = new Array<number>(
    CAPTURE_DETAIL_SIDE * CAPTURE_DETAIL_SIDE,
  ).fill(0);
  const counts = new Array<number>(
    CAPTURE_DETAIL_SIDE * CAPTURE_DETAIL_SIDE,
  ).fill(0);

  for (let row = 0; row < height; row += 1) {
    const cellRow = Math.min(
      CAPTURE_DETAIL_SIDE - 1,
      Math.floor((row * CAPTURE_DETAIL_SIDE) / height),
    );
    for (let column = 0; column < width; column += 1) {
      const at = (row * width + column) * 4;
      const value = lumaOf(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0);
      data[at] = value;
      data[at + 1] = value;
      data[at + 2] = value;

      const cell =
        cellRow * CAPTURE_DETAIL_SIDE +
        Math.min(
          CAPTURE_DETAIL_SIDE - 1,
          Math.floor((column * CAPTURE_DETAIL_SIDE) / width),
        );
      detail[cell] = (detail[cell] ?? 0) + value;
      counts[cell] = (counts[cell] ?? 0) + 1;
    }
  }

  return detail.map((total, cell) => total / Math.max(1, counts[cell] ?? 1));
}

/**
 * The window the reader was asked to fill, cropped out, enlarged and greyed.
 *
 * `null` when the canvas refuses a context, or before the stream has a size.
 * Called on the handful of frames of a burst, never on the others:
 * `ScannedFrame.capture` is a function for exactly this reason.
 */
/**
 * Where the crop lands and how big it is drawn: measured once, used twice.
 *
 * `captureOf` needs it to draw, and the diagnostics panel needs it to be read
 * off a photograph of somebody's screen. Computing it twice would be two
 * answers to «what did we actually hand the recogniser», and the one on the
 * screen would be the one nobody checks.
 */
function geometryOf(video: HTMLVideoElement): ScanGeometry | null {
  const box = video.getBoundingClientRect();
  const remPx = rootFontSize();
  // The same geometry the stylesheet draws from, which is the whole point of
  // `viewfinderWindow.ts`: there is no second number here to keep in step.
  const crop = viewfinderCrop({
    elementWidth: box.width,
    elementHeight: box.height,
    videoWidth: video.videoWidth,
    videoHeight: video.videoHeight,
    remPx,
  });
  if (crop === null || crop.width === 0 || crop.height === 0) return null;

  const scale = Math.min(
    MAX_UPSCALE,
    CAPTURE_TARGET_SIDE / Math.max(crop.width, crop.height),
  );

  return {
    videoWidth: video.videoWidth,
    videoHeight: video.videoHeight,
    elementWidth: box.width,
    elementHeight: box.height,
    remPx,
    cropX: crop.x,
    cropY: crop.y,
    cropWidth: crop.width,
    cropHeight: crop.height,
    canvasWidth: Math.max(1, Math.round(crop.width * scale)),
    canvasHeight: Math.max(1, Math.round(crop.height * scale)),
  };
}

function captureOf(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): CapturedPicture | null {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (context === null) return null;

  const plan = geometryOf(video);
  if (plan === null) return null;

  const crop = {
    x: plan.cropX,
    y: plan.cropY,
    width: plan.cropWidth,
    height: plan.cropHeight,
  };
  canvas.width = plan.canvasWidth;
  canvas.height = plan.canvasHeight;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    video,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );

  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const detail = greyAndMeasure(image, canvas.width, canvas.height);
  context.putImageData(image, 0, 0);

  return { imageUri: canvas.toDataURL("image/jpeg", CAPTURE_QUALITY), detail };
}

export type { BarcodeScannerProps, CapturedPicture, ScannedFrame };

export function BarcodeScanner({
  onDetected,
  onError,
  isActive,
  videoLabel,
  hintLabel,
  statusLabel,
  centreLabel,
  countdownLabel,
  countdownHint,
  onFrame,
}: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const doneRef = useRef(false);
  // Two canvases, made once and reused: one tiny one for the thumbnail of every
  // frame, one at reading size for the rare frame somebody wants to read. They
  // are never attached to the document — nothing here is drawn on screen.
  const thumbnailCanvas = useRef<HTMLCanvasElement | null>(null);
  const captureCanvas = useRef<HTMLCanvasElement | null>(null);
  const [isCameraLive, setIsCameraLive] = useState(false);

  const stopCamera = useCallback(() => {
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    if (videoRef.current !== null) videoRef.current.srcObject = null;
    setIsCameraLive(false);
  }, []);

  useEffect(() => {
    if (!isActive) {
      stopCamera();
      return;
    }

    doneRef.current = false;

    // Before anything is asked of a camera: on plain http there is none, and saying
    // so is more useful than any failure further down.
    const unavailable = cameraUnavailableError();
    if (unavailable !== null) {
      onError(unavailable);
      return;
    }

    const Detector = detectorConstructor();
    if (Detector === null) {
      // No decoder in this browser: only the picture fallback is left, and it
      // cannot decode either. The caller is told, and shows the upload anyway.
      onError(new Error("BarcodeDetector is not available in this browser"));
      return;
    }

    const detector = new Detector({ formats: FORMATS });
    let timer: ReturnType<typeof setInterval> | undefined;
    let cancelled = false;

    const readFrame = async (): Promise<void> => {
      const video = videoRef.current;
      if (video === null || doneRef.current || video.readyState < 2) return;
      const codes = await detector.detect(video);
      const first = codes[0];
      if (first === undefined || doneRef.current) return;
      doneRef.current = true;
      stopCamera();
      onDetected(first.rawValue);
    };

    /**
     * Hands one frame to whoever asked for frames. Cheap by construction: the
     * thumbnail is computed here, the picture only if the caller asks for it.
     *
     * Nothing is captured at all when nobody passed `onFrame` — an installation
     * without text refinement runs the camera exactly as it always did.
     */
    const offerFrame = (): void => {
      if (onFrame === undefined || doneRef.current) return;

      const video = videoRef.current;
      if (video === null || video.readyState < 2) return;

      thumbnailCanvas.current ??= document.createElement("canvas");
      const luma = thumbnailOf(video, thumbnailCanvas.current);
      if (luma === null) return;

      onFrame({
        luma,
        capture: () => {
          captureCanvas.current ??= document.createElement("canvas");

          return captureOf(video, captureCanvas.current);
        },
        // A function, so the layout it costs is paid only by a reader who has
        // the diagnostics panel open.
        geometry: () => geometryOf(video),
      });
    };

    const start = async (): Promise<void> => {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: VIDEO_CONSTRAINTS,
      });
      if (cancelled) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      streamRef.current = stream;
      wishForContinuousFocus(stream);
      const video = videoRef.current;
      setIsCameraLive(true);
      if (video !== null) {
        // `muted` as a React property does not always become the attribute in time
        // for the first frame, and iOS refuses to start a video that is not muted.
        video.muted = true;
        video.srcObject = stream;
        // `autoPlay` is not enough when the stream is assigned after mount: iOS
        // Safari leaves the preview frozen. A refused playback is NOT a refused
        // permission — the stream is there, only the element did not start — so it
        // travels under a name of its own and the reader gets a different sentence.
        try {
          await video.play();
        } catch (reason: unknown) {
          // Superseded is not refused: something else took the element, and
          // whatever took it is now responsible for playing it. See
          // `isSupersededPlayback`.
          if (!isSupersededPlayback(reason)) {
            const error = new Error(
              `Camera preview did not start: ${String(reason)}`,
            );
            error.name = PLAYBACK_REFUSED_ERROR;
            onError(error);
          }
        }
      }
      timer = setInterval(() => {
        void readFrame().catch((reason: unknown) => {
          onError(reason instanceof Error ? reason : new Error(String(reason)));
        });
        offerFrame();
      }, POLL_INTERVAL_MS);
    };

    void start().catch((reason: unknown) => {
      onError(reason instanceof Error ? reason : new Error(String(reason)));
    });

    return () => {
      cancelled = true;
      if (timer !== undefined) clearInterval(timer);
      stopCamera();
    };
  }, [isActive, onDetected, onError, onFrame, stopCamera]);

  return (
    /* The window's geometry comes down from `viewfinderWindow.ts` as two custom
       properties, because the stylesheet and the crop have to be the same
       rectangle and only one of them can be written in CSS. */
    <div className="nv-BarcodeScanner" style={viewfinderWindowStyle()}>
      <video
        ref={videoRef}
        className="nv-BarcodeScanner-video"
        data-live={isCameraLive ? "true" : "false"}
        aria-label={videoLabel}
        playsInline
        autoPlay
        muted
      />
      {/* The viewfinder is decoration over the picture: the veil keeps the
          window free, the guide on it says what to do with the pack — turn it,
          slowly, under the band — and the hint says it in words. */}
      <div className="nv-BarcodeScanner-viewfinder" aria-hidden="true">
        <div className="nv-BarcodeScanner-window">
          <SweepGuide />
        </div>
      </div>
      {/* La frase del secondo di avvio, al centro, dove guarda chi inquadra.
          Letta ad alta voce, al contrario del numero: è una frase, e dice che
          l'attesa è voluta. */}
      {centreLabel === undefined ? null : (
        <p className="nv-BarcodeScanner-centre" role="status">
          {centreLabel}
        </p>
      )}
      {/* Il conto alla rovescia, al centro della finestra. Informazione e non
          comando: dentro l'inquadratura non c'è niente da premere, e questo non
          si preme. Letto ad alta voce no: un numero che cambia ogni secondo in
          una regione viva è un disturbo, non un aiuto — la riga sotto dice che
          cosa fare e quella sì. */}
      {countdownLabel === undefined ? null : (
        <div className="nv-BarcodeScanner-countdown" aria-hidden="true">
          <span className="nv-BarcodeScanner-countdownNumber">
            {countdownLabel}
          </span>
          {countdownHint === undefined ? null : (
            <span className="nv-BarcodeScanner-countdownHint">
              {countdownHint}
            </span>
          )}
        </div>
      )}
      {/* Outside the `aria-hidden` viewfinder on purpose: this is the one thing
          on the picture that a reader who cannot see it needs read out. */}
      {statusLabel === undefined ? null : (
        <p className="nv-BarcodeScanner-status" role="status">
          {statusLabel}
        </p>
      )}
      <p className="nv-BarcodeScanner-hint">{hintLabel}</p>
    </div>
  );
}

export type BarcodePicturePickerProps = {
  /** Called with the barcode read off the picture. */
  readonly onDetected: (barcode: string) => void;
  /** Nothing readable in the picture, or no decoder at all. */
  readonly onError: (error: Error) => void;
  /** Label of the control, e.g. "Carica una foto del codice a barre". */
  readonly label: string;
};

/**
 * The way in for a reader whose camera cannot be used — **web only**, and never
 * drawn next to a working camera: on a phone the file input opens the camera, which
 * is the same gesture, and inside the native app there is nothing to pick.
 */
export function BarcodePicturePicker({
  onDetected,
  onError,
  label,
}: BarcodePicturePickerProps) {
  const pick = useCallback(
    (files: FileList | null) => {
      decodePicture(files, onDetected, onError);
    },
    [onDetected, onError],
  );

  return (
    <FileTrigger acceptedFileTypes={["image/*"]} onSelect={pick}>
      <Button variant="secondary">{label}</Button>
    </FileTrigger>
  );
}

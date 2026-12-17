/**
 * BarcodeScanner — the one component whose platform difference reaches the
 * implementation. Same name and same props as the mobile twin
 * (`onDetected(barcode)`, `isActive`, `videoLabel`, `hintLabel`), different
 * machinery: `expo-camera` there, `BarcodeDetector` here.
 *
 * **Inside the viewfinder there is no command.** The frame shows the picture, a
 * veil with a free window in the middle, four white corners that draw the shape of
 * the code and one short line underneath. Nothing to press: pressing «Scansiona»
 * in the navigation was already the consent, and a button over a live camera is
 * read as part of the picture, not as a control.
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
import type { BarcodeScannerProps, ScannedFrame } from "../scannerContract";
import { FileTrigger } from "react-aria-components";
import "./BarcodeScanner.css";
import { Button } from "./Button";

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
 * Smaller than the stream, which is asked for at 1920: a recogniser reads a brand
 * off a pack at this size perfectly well, and the serialisation and the reading
 * both cost roughly the square of this number. Larger buys nothing and is paid
 * for on every still frame.
 */
const CAPTURE_MAX_SIDE = 1024;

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

/**
 * The frame as a JPEG data URL, at reading size. `null` when the canvas refuses.
 *
 * Called on the one still frame that is worth reading, never on the others:
 * `ScannedFrame.capture` is a function for exactly this reason.
 */
function pictureOf(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): string | null {
  const context = canvas.getContext("2d");
  if (context === null) return null;

  const width = video.videoWidth;
  const height = video.videoHeight;
  if (width === 0 || height === 0) return null;

  const scale = Math.min(1, CAPTURE_MAX_SIDE / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  // JPEG and not PNG: a photograph of a pack compresses to a fraction of the
  // size, and a recogniser reads it just as well.
  return canvas.toDataURL("image/jpeg", 0.85);
}

export type { BarcodeScannerProps, ScannedFrame };

export function BarcodeScanner({
  onDetected,
  onError,
  isActive,
  videoLabel,
  hintLabel,
  statusLabel,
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
          return pictureOf(video, captureCanvas.current);
        },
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
          const error = new Error(
            `Camera preview did not start: ${String(reason)}`,
          );
          error.name = PLAYBACK_REFUSED_ERROR;
          onError(error);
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
    <div className="nv-BarcodeScanner">
      <video
        ref={videoRef}
        className="nv-BarcodeScanner-video"
        data-live={isCameraLive ? "true" : "false"}
        aria-label={videoLabel}
        playsInline
        autoPlay
        muted
      />
      {/* The viewfinder is decoration over the picture: the window says where to
          put the code, the hint underneath says it in words and stays readable. */}
      <div className="nv-BarcodeScanner-viewfinder" aria-hidden="true">
        <div className="nv-BarcodeScanner-window">
          <span className="nv-BarcodeScanner-corner" data-corner="top-start" />
          <span className="nv-BarcodeScanner-corner" data-corner="top-end" />
          <span
            className="nv-BarcodeScanner-corner"
            data-corner="bottom-start"
          />
          <span className="nv-BarcodeScanner-corner" data-corner="bottom-end" />
        </div>
      </div>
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

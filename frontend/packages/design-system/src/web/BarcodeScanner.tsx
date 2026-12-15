/**
 * BarcodeScanner — the one component whose platform difference reaches the
 * implementation. Same name and same props as the mobile twin
 * (`onDetected(barcode)`), different machinery: `expo-camera` there,
 * `BarcodeDetector` here, with an image upload as the fallback.
 *
 * Safari and Firefox have no `BarcodeDetector`. When it is missing, or when the
 * camera is refused, the component falls back to picking a picture — on a phone
 * the file input opens the camera, which is the same gesture for the user.
 *
 * The camera is asked for only when `isActive` turns true, and the stream is
 * released on unmount and whenever `isActive` turns false. A camera left on is
 * a defect that is only noticed on the user's own phone.
 *
 * No new dependency: browser APIs only.
 */
import { useCallback, useEffect, useRef, useState } from "react";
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

export type BarcodeScannerProps = {
  /** Called once, with the first barcode read. The scanner then stops. */
  readonly onDetected: (barcode: string) => void;
  /** Camera refused, decoding impossible, picture unreadable. */
  readonly onError: (error: Error) => void;
  /** The camera is asked for only while this is true. */
  readonly isActive: boolean;
  /** Accessible name of the live preview, e.g. "Inquadra il codice a barre". */
  readonly videoLabel: string;
  /** Label of the fallback, e.g. "Carica una foto del codice a barre". */
  readonly uploadLabel: string;
};

export function BarcodeScanner({
  onDetected,
  onError,
  isActive,
  videoLabel,
  uploadLabel,
}: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const doneRef = useRef(false);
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

    const start = async (): Promise<void> => {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (cancelled) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      streamRef.current = stream;
      if (videoRef.current !== null) videoRef.current.srcObject = stream;
      setIsCameraLive(true);
      timer = setInterval(() => {
        void readFrame().catch((reason: unknown) => {
          onError(reason instanceof Error ? reason : new Error(String(reason)));
        });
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
  }, [isActive, onDetected, onError, stopCamera]);

  const readPicture = useCallback(
    (files: FileList | null) => {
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
    },
    [onDetected, onError],
  );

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
      <FileTrigger acceptedFileTypes={["image/*"]} onSelect={readPicture}>
        <Button variant="secondary" size="sm">
          {uploadLabel}
        </Button>
      </FileTrigger>
    </div>
  );
}

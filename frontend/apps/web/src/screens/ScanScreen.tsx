/**
 * Scansiona — the design system's `BarcodeScanner` wired to `useBarcodeScan`.
 *
 * Three failures deserve a sentence of their own rather than the generic notice:
 * a page that did not arrive over https (there is no camera to refuse, and the only
 * thing left is the picture — the sentence says to change the address), a refused
 * camera (the reader can grant it, or use a picture) and a browser with
 * no decoder at all. The second one is what the ponyfill is for — `platform/
 * barcodeDetector` puts a ZXing decoder where the component looks for one — and
 * what is left to say is only said when even that fails to load.
 *
 * Turning a DOM error into one of the hook's reasons is web work: `DOMException`
 * and `NotAllowedError` do not exist on React Native, so the mapping lives here
 * and `useBarcodeScan` stays platform agnostic.
 */
import { useCallback, useState } from "react";
import {
  Alert,
  BarcodeScanner,
  Button,
  Card,
  Spinner,
} from "@nutrevo/design-system/web";
import { useBarcodeScan } from "@nutrevo/business-logic";
import type { ScanErrorReason } from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { ensureBarcodeDetector } from "../platform/barcodeDetector";
import { LookupPanel } from "../components/LookupPanel";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";

/** `NotAllowedError` is what every browser raises when the reader says no. */
const DENIED_NAMES = new Set(["NotAllowedError", "SecurityError"]);

/**
 * The two names `BarcodeScanner` gives its own failures. They are matched here and
 * not imported, because the component exports its pieces through
 * `@nutrevo/design-system/web` and these are not part of its public surface — the
 * screen already recognises `NotAllowedError` the same way.
 *
 * `NutrevoInsecureContextError`: the page came over plain http, so there is no
 * camera to open. `NutrevoPlaybackRefusedError`: the stream was granted and the
 * preview would not start, which is a different thing from a refused permission and
 * must never be shown as one.
 */
const INSECURE_CONTEXT_ERROR = "NutrevoInsecureContextError";

function reasonOf(error: Error): ScanErrorReason {
  if (error.name === INSECURE_CONTEXT_ERROR) {
    return "insecure_context";
  }
  if (error.message.includes("BarcodeDetector")) {
    return "unsupported";
  }
  if (error.message.includes("No barcode found")) {
    return "unreadable";
  }
  return "camera_failed";
}

export function ScanScreen() {
  const {
    state,
    lookup,
    start,
    onDetected,
    onFailed,
    onPermissionDenied,
    reset,
  } = useBarcodeScan();
  const [isActive, setIsActive] = useState(false);
  const [isPreparing, setIsPreparing] = useState(false);

  const openCamera = useCallback(() => {
    setIsPreparing(true);
    void ensureBarcodeDetector().then((available) => {
      setIsPreparing(false);
      if (!available) {
        onFailed("unsupported");
        return;
      }
      start();
      setIsActive(true);
    });
  }, [onFailed, start]);

  const handleError = useCallback(
    (error: Error) => {
      if (DENIED_NAMES.has(error.name)) {
        setIsActive(false);
        onPermissionDenied();
        return;
      }
      const reason = reasonOf(error);
      // Nothing will come of asking again: close the preview so the button is not
      // left disabled and the upload stays the one thing that can still be done.
      if (reason === "insecure_context" || reason === "unsupported") {
        setIsActive(false);
      }
      onFailed(reason);
    },
    [onFailed, onPermissionDenied],
  );

  const handleDetected = useCallback(
    (barcode: string) => {
      setIsActive(false);
      onDetected(barcode);
    },
    [onDetected],
  );

  const startOver = useCallback(() => {
    setIsActive(false);
    reset();
  }, [reset]);

  return (
    <>
      <ScreenHeader title={it.scan.title} description={it.scan.description} />

      {state.status === "permissionDenied" ? (
        <Alert
          tone="warning"
          title={it.scan.permissionDeniedTitle}
          description={it.scan.permissionDeniedDescription}
        />
      ) : null}

      {state.status === "error" ? (
        <Alert
          tone="warning"
          title={it.scan.errorTitle}
          description={translate.scanError(state.reason)}
        />
      ) : null}

      <div className="nvw-Screen-section">
        {state.status === "detected" ? (
          <Card padding="lg">
            <h2 className="nvw-Screen-sectionTitle">{it.scan.detectedTitle}</h2>
            <p className="nvw-Screen-text">{it.scan.detectedDescription}</p>
          </Card>
        ) : (
          <Card padding="lg">
            <BarcodeScanner
              isActive={isActive}
              onDetected={handleDetected}
              onError={handleError}
              videoLabel={it.scan.videoLabel}
              uploadLabel={it.scan.uploadLabel}
            />
            <div className="nvw-Screen-actions nvw-Screen-section">
              {isPreparing ? (
                <Spinner label={it.app.loading} size="sm" />
              ) : (
                <Button
                  variant="primary"
                  isDisabled={isActive}
                  onPress={openCamera}
                >
                  {it.scan.start}
                </Button>
              )}
            </div>
          </Card>
        )}
      </div>

      <div className="nvw-Screen-section">
        <LookupPanel state={lookup} onReset={startOver} />
      </div>

      {state.status === "idle" ? null : (
        <div className="nvw-Screen-section nvw-Screen-actions">
          <Button variant="secondary" onPress={startOver}>
            {it.scan.reset}
          </Button>
        </div>
      )}
    </>
  );
}

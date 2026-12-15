/**
 * Scansiona — the design system's `BarcodeScanner` wired to `useBarcodeScan`.
 *
 * The camera is the one genuine platform difference of the project, and it is
 * already behind the component: `expo-camera` here, `BarcodeDetector` on the web.
 * `useBarcodeScan` is the same hook on both sides and knows nothing about either.
 *
 * Turning the camera's refusal into one of the hook's reasons is mobile work and
 * stays here, exactly as the `DOMException` mapping stays on the web. There is no
 * upload fallback on a phone: a phone that cannot open its camera is told to
 * search by name instead of being offered a file picker it has no use for.
 */
import { useCallback, useState } from "react";
import {
  Alert,
  BarcodeScanner,
  Button,
  Card,
} from "@nutrevo/design-system/mobile";
import { useBarcodeScan } from "@nutrevo/business-logic";
import type { ScanErrorReason } from "@nutrevo/business-logic";
import { it, translate } from "../i18n/it";
import { LookupPanel } from "../components/LookupPanel";
import { Paragraph, Screen, ScreenHeader, Section } from "../components/Screen";

/** What `expo-camera` says when the reader has said no. */
const DENIED = /denied|permission/i;

function reasonOf(error: Error): ScanErrorReason {
  return /unavailable|not available|unsupported/i.test(error.message)
    ? "unsupported"
    : "camera_failed";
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

  const openCamera = useCallback(() => {
    start();
    setIsActive(true);
  }, [start]);

  const handleError = useCallback(
    (error: Error) => {
      if (DENIED.test(error.message)) {
        setIsActive(false);
        onPermissionDenied();
        return;
      }
      onFailed(reasonOf(error));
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
    <Screen>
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

      <Section>
        {state.status === "detected" ? (
          <Card padding="lg">
            <Paragraph>{it.scan.detectedTitle}</Paragraph>
            <Paragraph tone="muted">{it.scan.detectedDescription}</Paragraph>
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
            <Button
              variant="primary"
              isDisabled={isActive}
              onPress={openCamera}
            >
              {it.scan.start}
            </Button>
          </Card>
        )}
      </Section>

      <Section>
        <LookupPanel state={lookup} onReset={startOver} />
      </Section>

      {state.status === "idle" ? null : (
        <Button variant="secondary" onPress={startOver}>
          {it.scan.reset}
        </Button>
      )}
    </Screen>
  );
}

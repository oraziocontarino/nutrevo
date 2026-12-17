/**
 * Scansiona — the design system's `BarcodeScanner` wired to `useBarcodeScan`.
 *
 * **The camera starts by itself**, exactly as on the web: pressing «Scansiona» in
 * the navigation was already the consent, and nothing is drawn inside the frame.
 * The behaviour is the same on both platforms, so the words are the same too and
 * live in `@nutrevo/i18n`.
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
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  BarcodeScanner,
  Button,
  Card,
  Spinner,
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
    retryWithName,
    onFailed,
    onPermissionDenied,
    reset,
  } = useBarcodeScan();
  const [isActive, setIsActive] = useState(false);

  const openCamera = useCallback(() => {
    start();
    setIsActive(true);
  }, [start]);

  // On arrival, and only on arrival: `openCamera` is stable, so this runs once.
  useEffect(() => {
    openCamera();
  }, [openCamera]);

  const handleError = useCallback(
    (error: Error) => {
      setIsActive(false);
      if (DENIED.test(error.message)) {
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
    openCamera();
  }, [openCamera, reset]);

  /** Read, and the search has not spoken yet: see the web twin's note. */
  const isSearchingFromCode =
    state.status === "detected" &&
    (lookup.status === "idle" || lookup.status === "submitting");

  const isCameraBlocked =
    state.status === "error" || state.status === "permissionDenied";

  const canStartOver = isCameraBlocked || lookup.status === "candidates";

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
        {isSearchingFromCode ? (
          <Card padding="lg">
            <Spinner label={it.scan.detectedSpinnerLabel} size="lg" />
            <Paragraph>{it.scan.detectedTitle}</Paragraph>
            <Paragraph tone="muted">{it.scan.detectedDescription}</Paragraph>
          </Card>
        ) : null}

        {/* The frame: no Card around it, and nothing on top of it. */}
        {state.status === "scanning" ? (
          <BarcodeScanner
            isActive={isActive}
            onDetected={handleDetected}
            onError={handleError}
            videoLabel={it.scan.videoLabel}
            hintLabel={it.scan.hint}
          />
        ) : null}
      </Section>

      {/*
        La staffetta fra la scheda «Codice rilevato» e il pannello, esclusiva nei
        due versi come sul web: finché l'attesa è quella del codice appena letto
        il pannello non si disegna, perché il suo stato `submitting` ha una
        rotella propria e sarebbe la seconda.
      */}
      <Section>
        {isSearchingFromCode ? null : (
          <LookupPanel
            state={lookup}
            onReset={startOver}
            origin="scan"
            onName={retryWithName}
          />
        )}
      </Section>

      {canStartOver ? (
        <Button variant="secondary" onPress={startOver}>
          {it.scan.reset}
        </Button>
      ) : null}
    </Screen>
  );
}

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
 * **The same frames are read twice**, exactly as on the web: the barcode decoder
 * and, beside it, `useOcrScan` reading the text printed on the front, for the
 * boxes whose code leads nowhere. A code always wins over a reading. Both screens
 * are the same code because both hooks are the same hooks — the only thing that
 * differs is inside `BarcodeScanner` and inside `ocr.native.ts`, and neither
 * screen can tell.
 *
 * On a phone the reading is **not connected yet**: the recogniser needs native
 * code that arrives with the development build, so `ocr.native.ts` answers «no
 * text here» for every frame and this screen simply never shows a reading. It is
 * wired exactly as the web one so that the day it does answer, nothing here
 * changes.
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
  ScanDiagnosticsPanel,
  Spinner,
} from "@nutrevo/design-system/mobile";
import {
  scanDiagnosticFacts,
  useBarcodeScan,
  useCapabilities,
  useOcrScan,
} from "@nutrevo/business-logic";
import type { ScanErrorReason } from "@nutrevo/business-logic";
import {
  scanDiagnostics,
  scanDiagnosticLabels,
  scanDiagnosticWords,
  scanReadingFailed,
  scanSearchForReading,
  scanSearching,
  scanSearchingProgress,
  scanViewfinder,
} from "@nutrevo/i18n";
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
    searchByName,
    onFailed,
    onPermissionDenied,
    reset,
  } = useBarcodeScan();
  const { textRefinement } = useCapabilities();
  /*
   * Il pannello di diagnostica, identico al web, due stati per la stessa
   * ragione: `isDiagnosed` non torna mai falso, perché la scansione
   * successiva è quella che la persona sta per rifare apposta.
   */
  const [isDiagnosed, setIsDiagnosed] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  /*
   * Destructured, and that is not a style choice: `useOcrScan` returns a fresh
   * object every render, while the callbacks inside it are stable. Depending on
   * the object would make `handleDetected` change identity on every render, and
   * `BarcodeScanner` lists `onDetected` among its effect's dependencies — the
   * camera would be torn down and reopened on every single render.
   */
  const {
    phase: readingPhase,
    failure: readingFailure,
    secondsLeft,
    readingsDone,
    readingsPlanned,
    searchingStep,
    isCameraWanted,
    preview: reading,
    suggestion,
    status: viewfinder,
    onFrame: onCameraFrame,
    abandon: abandonReading,
    reset: resetReading,
    giveUp: giveUpReading,
    diagnostics,
  } = useOcrScan({ enabled: textRefinement, diagnostics: isDiagnosed });
  const [isActive, setIsActive] = useState(false);

  const openDiagnostics = useCallback(() => {
    setIsDiagnosed(true);
    setIsPanelOpen(true);
  }, []);

  const closeDiagnostics = useCallback(() => {
    setIsPanelOpen(false);
  }, []);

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
      // The code wins: whatever the reading was about to propose is dropped.
      abandonReading();
      onDetected(barcode);
    },
    [abandonReading, onDetected],
  );

  /** The reading proposes a name, and the name starts the same search a code would. */
  const searchForReading = useCallback(() => {
    if (suggestion === null) return;
    const words = [suggestion.brand, suggestion.name]
      .filter((word) => word !== null)
      .join(" ");
    searchByName(words);
  }, [searchByName, suggestion]);

  /** «Prova di nuovo»: rifà solo la lettura del fronte, fotocamera compresa. */
  const retryReading = useCallback(() => {
    resetReading();
    setIsActive(false);
    openCamera();
  }, [openCamera, resetReading]);

  const startOver = useCallback(() => {
    setIsActive(false);
    reset();
    resetReading();
    openCamera();
  }, [openCamera, reset, resetReading]);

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

        {/* Il riquadro sparisce insieme alla fotocamera, come sul web. */}
        {state.status === "scanning" && isCameraWanted ? (
          <BarcodeScanner
            /* A zero il conto chiude la fotocamera: il riconoscimento non
               contende più il processore all'anteprima. */
            isActive={isActive && isCameraWanted}
            onDetected={handleDetected}
            onError={handleError}
            videoLabel={it.scan.videoLabel}
            // The line under the window promises only what this installation
            // actually does.
            hintLabel={textRefinement ? it.scan.hintWithReading : it.scan.hint}
            // Quello che sta succedendo, sopra la finestra. Sul telefono il
            // lettore oggi non c'è (`ocr.native.ts` risponde «absent»), quindi
            // la riga resta vuota e non si disegna: non promette una lettura che
            // qui non avviene.
            {...(scanViewfinder[viewfinder] === null
              ? {}
              : { statusLabel: scanViewfinder[viewfinder] })}
            // Il conto alla rovescia, identico al web: chi tiene la scatola sa
            // quanto tempo sta perdendo.
            /* Il secondo di avvio, al centro, come sul web. */
            {...(readingPhase === "arming"
              ? { centreLabel: it.scan.startingSoon }
              : {})}
            {...(secondsLeft === null
              ? {}
              : {
                  countdownLabel: String(secondsLeft),
                  countdownHint: it.scan.countdownHint,
                })}
            onFrame={onCameraFrame}
          />
        ) : null}

        {/* «Ricerca in corso» al posto della fotocamera, con a che punto è e
            un bottone per rinunciare: nessuna fase è una trappola. */}
        {readingPhase === "recognising" && state.status === "scanning" ? (
          <Card padding="lg">
            <Spinner label={it.scan.searchingSpinnerLabel} size="lg" />
            <Paragraph>{it.scan.searchingTitle}</Paragraph>
            <Paragraph tone="muted">{scanSearching[searchingStep]}</Paragraph>
            {searchingStep === "reading" && readingsPlanned > 0 ? (
              <Paragraph tone="muted">
                {scanSearchingProgress(readingsDone, readingsPlanned)}
              </Paragraph>
            ) : null}
            <Button variant="secondary" onPress={giveUpReading}>
              {it.scan.giveUp}
            </Button>
          </Card>
        ) : null}

        {/* Il fallimento è un esito, non un guasto. Sul telefono la via a mano
            è la ricerca per nome che il pannello offre già, quindi qui restano
            la frase e «prova di nuovo». */}
        {readingPhase === "failed" &&
        readingFailure !== null &&
        state.status === "scanning" ? (
          <Card padding="lg">
            <Paragraph>{scanReadingFailed[readingFailure].title}</Paragraph>
            <Paragraph tone="muted">
              {scanReadingFailed[readingFailure].description}
            </Paragraph>
            <Button variant="secondary" onPress={retryReading}>
              {it.scan.tryAgain}
            </Button>
          </Card>
        ) : null}

        {reading !== null && state.status === "scanning" ? (
          <Card padding="lg">
            <Paragraph>{it.scan.readingTitle}</Paragraph>
            <Paragraph tone="muted">{reading}</Paragraph>
            {suggestion === null ? null : (
              <Button variant="primary" onPress={searchForReading}>
                {scanSearchForReading(suggestion.brand, suggestion.name)}
              </Button>
            )}
          </Card>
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

      {/* Il pannello di diagnostica, in fondo e mai sopra la fotocamera, come
          sul web: si apre da una voce che si vede, e niente di quello che
          mostra lascia il dispositivo. */}
      <Section>
        {isPanelOpen ? (
          <Card padding="lg">
            <ScanDiagnosticsPanel
              title={scanDiagnostics.title}
              rows={scanDiagnosticFacts({
                diagnostics,
                phase: readingPhase,
                failure: readingFailure,
              }).map((fact) => ({
                label: scanDiagnosticLabels[fact.key],
                value:
                  fact.word === null
                    ? fact.value
                    : scanDiagnosticWords[fact.word],
              }))}
              textsTitle={scanDiagnostics.textsTitle}
              /* Dato non fidato: la fotografia di una scatola, letta da una
                 macchina. Si mostra come testo e non si interpreta. */
              texts={diagnostics.readings.map((reading) => reading.text)}
              emptyLabel={scanDiagnostics.noTexts}
              closeLabel={scanDiagnostics.close}
              onClose={closeDiagnostics}
            />
            <Paragraph tone="muted">{scanDiagnostics.privacy}</Paragraph>
          </Card>
        ) : (
          <Button variant="secondary" onPress={openDiagnostics}>
            {scanDiagnostics.open}
          </Button>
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

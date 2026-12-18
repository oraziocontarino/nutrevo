/**
 * Scansiona — the design system's `BarcodeScanner` wired to `useBarcodeScan`.
 *
 * **The camera starts by itself.** Pressing «Scansiona» in the navigation was
 * already the consent: arriving here and finding an «accendi la fotocamera» button
 * was one step more than anybody understood. So the screen asks for the decoder
 * and the camera on mount, and there is nothing to press inside the frame.
 *
 * **The picture is offered only when the camera cannot be used** — refused, plain
 * http, a browser with no decoder, a camera that broke. A reader whose camera
 * works never sees it, because next to a live preview it is noise.
 *
 * Three failures deserve a sentence of their own rather than the generic notice:
 * a page that did not arrive over https (there is no camera to refuse, and the only
 * thing left is the picture — the sentence says to change the address), a refused
 * camera (the reader can grant it, or use a picture) and a browser with
 * no decoder at all. The second one is what the ponyfill is for — `platform/
 * barcodeDetector` puts a ZXing decoder where the component looks for one — and
 * what is left to say is only said when even that fails to load.
 *
 * **The same frames are read twice.** The barcode decoder runs as it always has,
 * and beside it `useOcrScan` reads the text printed on the front — the brand and
 * the name — for the boxes whose code leads nowhere, which in Italy is most of
 * them. Nobody chooses between the two: if a code appears it wins, because it is
 * an exact datum and a reading is a probable one, and the reading in flight is
 * abandoned.
 *
 * The recognition happens in this page: no frame is ever uploaded. Only the words
 * it produced go to the server, to be tidied, and only where this installation
 * can tidy them — `capabilities.textRefinement`. Where it cannot, nothing is read
 * at all and nothing is said about it: a raw reading is our own noise, and a
 * feature an installation does not have is not a fault to announce.
 *
 * Turning a DOM error into one of the hook's reasons is web work: `DOMException`
 * and `NotAllowedError` do not exist on React Native, so the mapping lives here
 * and `useBarcodeScan` stays platform agnostic.
 */
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  BarcodePicturePicker,
  BarcodeScanner,
  Card,
  Button,
  ScanDiagnosticsPanel,
  Spinner,
} from "@nutrevo/design-system/web";
import {
  scanDiagnosticFacts,
  useBarcodeScan,
  useCapabilities,
  useOcrScan,
} from "@nutrevo/business-logic";
import type { ScanErrorReason } from "@nutrevo/business-logic";
import {
  formatScanTimings,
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
import { ensureBarcodeDetector } from "../platform/barcodeDetector";
import { LookupPanel, NameNeeded } from "../components/LookupPanel";
import { ScreenHeader } from "../components/ProductCard";
import "./screens.css";

/** `NotAllowedError` is what every browser raises when the reader says no. */
const DENIED_NAMES = new Set(["NotAllowedError", "SecurityError"]);

/**
 * The name `BarcodeScanner` gives the one failure that is not a refusal and not a
 * breakage. It is matched here and not imported, because the component exports its
 * pieces through `@nutrevo/design-system/web` and this is not part of its public
 * surface — the screen already recognises `NotAllowedError` the same way.
 *
 * `NutrevoInsecureContextError`: the page came over plain http, so there is no
 * camera to open.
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
    retryWithName,
    searchByName,
    onFailed,
    onPermissionDenied,
    reset,
  } = useBarcodeScan();
  const { textRefinement } = useCapabilities();
  /*
   * Il pannello di diagnostica, e il motivo per cui sono due stati e non uno.
   *
   * `isDiagnosed` non torna mai falso: raccogliere quei numeri costa — la
   * geometria è un calcolo di layout, quattro volte al secondo sotto una
   * fotocamera viva — quindi non si paga finché nessuno ha aperto il pannello,
   * ma una volta aperto si continua a misurare anche dopo che è stato chiuso,
   * o la scansione successiva, che è quella che la persona sta per rifare
   * apposta, tornerebbe a non misurare niente.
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
    timings,
    onFrame: onCameraFrame,
    abandon: abandonReading,
    reset: resetReading,
    giveUp: giveUpReading,
    diagnostics,
  } = useOcrScan({ enabled: textRefinement, diagnostics: isDiagnosed });
  /* La riga dei tempi, tradotta dalla app: `business-logic` conta i
     millisecondi e `i18n` li dice in italiano, e nessuno dei due conosce
     l'altro. */
  const timingsLine = formatScanTimings(timings);
  const [isActive, setIsActive] = useState(false);
  const [isPreparing, setIsPreparing] = useState(true);

  const openDiagnostics = useCallback(() => {
    setIsDiagnosed(true);
    setIsPanelOpen(true);
  }, []);

  const closeDiagnostics = useCallback(() => {
    setIsPanelOpen(false);
  }, []);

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

  // On arrival, and only on arrival: `openCamera` is stable, so this runs once.
  useEffect(() => {
    openCamera();
  }, [openCamera]);

  const handleError = useCallback(
    (error: Error) => {
      // Whatever went wrong, the preview is over: the stream is released and the
      // picture takes its place. Asking the same camera again in the same breath
      // only produces the same refusal.
      setIsActive(false);
      if (DENIED_NAMES.has(error.name)) {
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

  /**
   * «Prova di nuovo» dopo una lettura che non ha dato niente.
   *
   * Rifà **solo** la lettura del fronte, fotocamera compresa: la ricerca per
   * codice non è mai partita, e non c'è niente da buttare via.
   */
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

  /**
   * The code has been read and the search has not yet said anything: this is the
   * frame the reader must not be left guessing in, so it replaces the viewfinder
   * with a spinner and a sentence. As soon as the search has something to say,
   * `LookupPanel` takes over — two spinners at once would be two waits.
   *
   * La staffetta è esclusiva per costruzione, e deve esserlo in tutt'e due i
   * versi: finché questa riga è vera il pannello non si disegna affatto (vedi
   * sotto), perché il suo stato `submitting` ha una rotella propria e sarebbe
   * la seconda. Appena il `pending` arriva — anche se arriva subito — questa
   * diventa falsa e il pannello prende il posto della scheda, senza un fotogramma
   * in cui ci siano tutt'e due o nessuna delle due.
   */
  const isSearchingFromCode =
    state.status === "detected" &&
    (lookup.status === "idle" || lookup.status === "submitting");

  const isCameraBlocked =
    state.status === "error" || state.status === "permissionDenied";

  /**
   * «Scansiona un altro prodotto», in one place and after the outcome. Never next
   * to a live camera, and never where `LookupPanel` already offers its own way
   * out (`notFound` and `failed` carry a «riprova» that calls this very function).
   */
  const canStartOver =
    (isCameraBlocked || lookup.status === "candidates") && !isPreparing;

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
        {isSearchingFromCode ? (
          <Card padding="lg">
            <div className="nvw-Scan-detected">
              <Spinner label={it.scan.detectedSpinnerLabel} size="lg" />
              <div>
                <h2 className="nvw-Screen-sectionTitle">
                  {it.scan.detectedTitle}
                </h2>
                <p className="nvw-Screen-text">{it.scan.detectedDescription}</p>
              </div>
            </div>
          </Card>
        ) : null}

        {/* Il riquadro: nessuna Card intorno, e niente sopra.
            Sparisce insieme alla fotocamera quando il conto arriva a zero: un
            mirino spento sotto una riga che dice «inquadra la confezione» è un
            invito a fare una cosa che non serve più. */}
        {state.status === "scanning" && isCameraWanted ? (
          <div className="nvw-Scan-frame">
            <BarcodeScanner
              /* A zero il conto chiude la fotocamera: il processore torna al
                 riconoscimento, e chi guarda smette di vedere un'anteprima viva
                 sotto una schermata che sta facendo un'altra cosa. */
              isActive={isActive && isCameraWanted}
              onDetected={handleDetected}
              onError={handleError}
              videoLabel={it.scan.videoLabel}
              // The line under the window promises only what this installation
              // actually does: where there is no refinement, the front of the
              // pack is not read and the hint must not say it is.
              hintLabel={
                textRefinement ? it.scan.hintWithReading : it.scan.hint
              }
              /* Quello che sta succedendo, in una riga sopra la finestra. È la
                 metà che mancava: finché non c'era, chi inquadrava non poteva
                 distinguere «sto lavorando» da «sono rotto», e nemmeno noi. La
                 frase è `null` quando non c'è niente da dire, e allora la riga
                 non si disegna affatto. */
              {...(scanViewfinder[viewfinder] === null
                ? {}
                : { statusLabel: scanViewfinder[viewfinder] })}
              /* Il conto alla rovescia: chi tiene la scatola sa quanto tempo
                 sta perdendo, e noi sappiamo di avere quei secondi per
                 raccogliere i fotogrammi migliori che passano. */
              /* Il secondo di avvio: la frase sta al centro, dove poi
                 comparirà il conto, così chi guarda non sposta gli occhi. */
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
          </div>
        ) : null}

        {/* «Ricerca in corso», che prende il posto della fotocamera.
            Non una percentuale finta — sarebbe un'altra cosa che non sta
            succedendo — ma che cosa si sta facendo e a che punto è. E un
            bottone per rinunciare: nessuna fase di questa schermata è una
            trappola, e la regola sta accanto alle fasi, in `scanPhase.ts`. */}
        {readingPhase === "recognising" && state.status === "scanning" ? (
          <Card padding="lg">
            <div className="nvw-Scan-detected">
              <Spinner label={it.scan.searchingSpinnerLabel} size="lg" />
              <div>
                <h2 className="nvw-Screen-sectionTitle">
                  {it.scan.searchingTitle}
                </h2>
                <p className="nvw-Screen-text">
                  {scanSearching[searchingStep]}
                </p>
                {searchingStep === "reading" && readingsPlanned > 0 ? (
                  <p className="nvw-Scan-timings">
                    {scanSearchingProgress(readingsDone, readingsPlanned)}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="nvw-Screen-actions">
              <Button variant="secondary" onPress={giveUpReading}>
                {it.scan.giveUp}
              </Button>
            </div>
          </Card>
        ) : null}

        {/* Il fallimento è un esito, non un guasto: parole semplici, nessun
            codice d'errore, «prova di nuovo» accanto — e, visto che il modulo
            a mano c'è già, anche la via di scrivere marca e nome, che è la
            cosa che una persona davanti a una scatola può sempre fare. */}
        {readingPhase === "failed" &&
        readingFailure !== null &&
        state.status === "scanning" ? (
          <Card padding="lg">
            <NameNeeded
              title={scanReadingFailed[readingFailure].title}
              description={scanReadingFailed[readingFailure].description}
              onName={searchByName}
              onReset={retryReading}
              retryLabel={it.scan.tryAgain}
            />
            {/* I millisecondi, dove può leggerli chi li ha spesi. Qui e non
                sotto il mirino: con il conto alla rovescia la schermata ha già
                i suoi numeri sotto gli occhi, e questi servono quando qualcosa
                va storto — cioè esattamente qui. Solo durate e conteggi: né
                l'immagine né il testo escono di qui (`timings.ts`). */}
            {timingsLine === null ? null : (
              <p className="nvw-Scan-timings">{timingsLine}</p>
            )}
          </Card>
        ) : null}

        {reading !== null && state.status === "scanning" ? (
          <Card padding="lg">
            <h2 className="nvw-Screen-sectionTitle">{it.scan.readingTitle}</h2>
            {/* The tidied reading, which is what was asked for. Never a brand
                the server would not vouch for: that arrives, or does not, as
                `suggestion`. */}
            <p className="nvw-Screen-text">{reading}</p>
            {suggestion === null ? null : (
              <div className="nvw-Screen-actions">
                <Button variant="primary" onPress={searchForReading}>
                  {scanSearchForReading(suggestion.brand, suggestion.name)}
                </Button>
              </div>
            )}
          </Card>
        ) : null}

        {isPreparing ? (
          <Card padding="lg">
            <Spinner label={it.scan.preparing} size="lg" />
          </Card>
        ) : null}

        {isCameraBlocked ? (
          <div className="nvw-Screen-actions">
            <BarcodePicturePicker
              onDetected={handleDetected}
              onError={handleError}
              label={it.scan.uploadLabel}
            />
          </div>
        ) : null}
      </div>

      <div className="nvw-Screen-section">
        {isSearchingFromCode ? null : (
          <LookupPanel
            state={lookup}
            onReset={startOver}
            origin="scan"
            onName={retryWithName}
          />
        )}
      </div>

      {/* Il pannello di diagnostica, in fondo e mai sopra la fotocamera.
          Si apre da una voce che si vede: un gesto segreto non serve a chi
          deve mandare lo screenshot, ed è l'unica cosa che impedisce alla
          prossima diagnosi di essere la quarta ipotesi di fila. Niente di
          quello che mostra lascia il dispositivo. */}
      <div className="nvw-Screen-section">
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
              /* Dato non fidato: è la fotografia di una scatola, letta da una
                 macchina. Si mostra come testo e non si interpreta. */
              texts={diagnostics.readings.map((reading) => reading.text)}
              emptyLabel={scanDiagnostics.noTexts}
              closeLabel={scanDiagnostics.close}
              onClose={closeDiagnostics}
            />
            <p className="nvw-Scan-timings">{scanDiagnostics.privacy}</p>
          </Card>
        ) : (
          <div className="nvw-Screen-actions">
            <Button variant="secondary" onPress={openDiagnostics}>
              {scanDiagnostics.open}
            </Button>
          </div>
        )}
      </div>

      {canStartOver ? (
        <div className="nvw-Screen-section nvw-Screen-actions">
          <Button variant="secondary" onPress={startOver}>
            {it.scan.reset}
          </Button>
        </div>
      ) : null}
    </>
  );
}

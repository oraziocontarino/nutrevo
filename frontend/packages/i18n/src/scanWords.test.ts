/**
 * Le parole nuove della schermata di scansione.
 *
 * Due sono quelle che l'utente ha chiesto — «l'analisi partirà a breve» e, un
 * secondo dopo, «scansione in corso» — e una regola di `CLAUDE.md` le vincola
 * tutt'e due: **non dire mai una cosa che non è successa**. La prima non può
 * promettere che si sta già leggendo, perché non si sta leggendo; la seconda
 * non può nominare il web, l'AI o la rete, perché in quei cinque secondi non
 * ne tocchiamo nessuno.
 *
 * Le altre sono quelle del pannello di diagnostica, che è la cosa che impedisce
 * la quarta diagnosi inventata. Lì la regola è un'altra: **le etichette
 * devono esserci tutte**, perché una riga che manca è un numero che chi manda
 * lo screenshot non ci manda.
 */
import { describe, expect, it } from "vitest";
import { scan, scanReadingFailed, scanViewfinder } from "./text/scan.js";
import {
  scanDiagnostics,
  scanDiagnosticLabels,
  scanDiagnosticWords,
} from "./text/scanDiagnostics.js";

describe("la fase di avvio", () => {
  it("dice che sta per cominciare, e non che sta già leggendo", () => {
    expect(scan.startingSoon).toMatch(/breve/i);
    expect(scan.startingSoon).not.toMatch(/legg|cerc|analizz[ai]amo/i);
  });
});

/**
 * Il conto dei cinque secondi, dopo il protocollo a rotazione.
 *
 * Le due regole che il testo deve soddisfare insieme:
 *
 *  - **dice il gesto giusto**: nei cinque secondi la confezione si ruota, non
 *    si tiene ferma. Una frase che chiede l'opposto del protocollo è il difetto
 *    che SCAN-SWEEP.md esiste per chiudere, scritto nell'ultimo posto in cui
 *    qualcuno lo cercherebbe;
 *  - **non nomina ciò che non tocca**: in quei cinque secondi né il web né il
 *    modello lavorano, e `CLAUDE.md` lo vieta in modo generale.
 *
 * E non chiede la fermata da nessuna parte: `!/ferm/i` è la riga che impedisce
 * al vecchio gesto di rientrare in una frase nuova.
 */
describe("il conto della rotazione", () => {
  it("invita a ruotare lentamente la confezione nel riquadro", () => {
    expect(scan.countdownHint).toMatch(/ruota.*lent/i);
    expect(scan.countdownHint).toMatch(/riquadro/i);
    expect(scan.countdownHint).not.toMatch(/ferm/i);
  });

  it("non nomina il web, l'AI e non promette la fermata", () => {
    expect(scan.countdownHint).not.toMatch(/\bweb\b|\bAI\b|intelligenza/i);
  });
});

/**
 * Le righe del mirino: una per stato, mai una per stato sbagliato.
 *
 * L'elenco delle chiavi è copiato da `ViewfinderStatus` (in
 * `@nutrevo/business-logic`) e non importato: `i18n` è una foglia. Se una chiave
 * cambia là e non qui, prima di questo test parla il typecheck della app — che
 * indicizza `scanViewfinder[viewfinder]` — ma il test dice **quale** dei due ha
 * torto, e lo dice anche a chi non ha la app aperta.
 *
 * La forma è quella decisa con lo sweep: `hold_still` e `holding` sono fuori
 * perché insegnavano a fermarsi, su un cilindro il gesto inutile.
 */
describe("le righe del mirino", () => {
  it("ha una frase per ogni stato, nessuna di più e nessuna di meno", () => {
    expect(Object.keys(scanViewfinder).sort()).toEqual(
      [
        "idle",
        "unavailable",
        "too_dark",
        "move_closer",
        "rotate",
        "turning",
      ].sort(),
    );
  });

  it("dice la rotazione con due parole che non promettono la fermata", () => {
    expect(scanViewfinder.rotate).toMatch(/ruota/i);
    expect(scanViewfinder.rotate).not.toMatch(/ferm/i);
    // `turning` è la conferma: «così», mentre il fotogramma buono entra davvero.
    expect(scanViewfinder.turning).toMatch(/ruota/i);
    expect(scanViewfinder.turning).not.toMatch(/ferm/i);
    // E la riga vuota resta vuota: a fotocamera chiusa non c'è mirino.
    expect(scanViewfinder.idle).toBeNull();
  });
});

describe("il pannello di diagnostica", () => {
  it("ha un'etichetta per ogni riga che la logica produce", () => {
    // L'elenco è copiato da `SCAN_DIAGNOSTIC_KEYS` e non importato: `i18n` è
    // una foglia e non conosce `business-logic`. Chi aggiunge una riga là e la
    // dimentica qui rompe il typecheck della app — e, prima ancora, questo.
    expect(Object.keys(scanDiagnosticLabels).sort()).toEqual(
      [
        "phase",
        "failure",
        "video",
        "element",
        "remPx",
        "crop",
        "canvas",
        "framesSeen",
        "framesKept",
        "tooDark",
        "noContrast",
        "outOfBucket",
        "readings",
        "mergedChars",
        "verdict",
      ].sort(),
    );
  });

  it("ha una parola per ogni valore che è una parola", () => {
    expect(Object.keys(scanDiagnosticWords).sort()).toEqual(
      [
        "idle",
        "arming",
        "collecting",
        "recognising",
        "done",
        "failed",
        "unreadable",
        "reader_unavailable",
        "service",
        "cancelled",
        "too_few_words",
        "too_light",
        "nothing_new",
        "none",
        "unknown",
        "worth",
      ].sort(),
    );
  });

  it("dice da dove si apre e che niente esce dal dispositivo", () => {
    expect(scanDiagnostics.open).toMatch(/dettagli/i);
    expect(scanDiagnostics.privacy).toMatch(/non escono|non esce|resta/i);
  });
});

/**
 * La frase di «non è riuscito», dopo lo sweep.
 *
 * È il punto in cui il vecchio protocollo sopravviveva più facilmente: «riprova,
 * con la confezione ferma» è una frase gentile, vera per una scatola piatta e
 * sbagliata per una lattina — ed è la riga che un test di copia non guarda
 * mai, perché non è un'etichetta. Regola del progetto: l'interfaccia non
 * promette — e non ordina — il gesto che la raccolta non fa.
 */
describe("il «prova di nuovo» della lettura", () => {
  it("non chiede mai la fermata: chiede la luce e il gesto giusto", () => {
    expect(scanReadingFailed.unreadable.description).not.toMatch(/ferm/i);
    expect(scanReadingFailed.unreadable.description).toMatch(/ruota/i);
  });
});

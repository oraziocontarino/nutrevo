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
import { scan } from "./text/scan.js";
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

  it("dice che la scansione è in corso, senza nominare il web né l'AI", () => {
    expect(scan.countdownHint).toMatch(/scansione in corso/i);
    expect(scan.countdownHint).not.toMatch(/\bweb\b|\bAI\b|intelligenza/i);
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
        "moving",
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

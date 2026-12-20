/**
 * Le righe del pannello: che cosa dicono, e che cosa non possono dire.
 *
 * Il pannello esiste per chiudere una diagnosi con uno screenshot invece che
 * con tre giorni di ipotesi, quindi quello che conta qui è che **nessun fatto
 * manchi** e che nessuna riga dica una parola in una lingua: le parole le mette
 * la app da `@nutrevo/i18n`, e qui viaggiano chiavi e numeri.
 */
import { describe, expect, it } from "vitest";
import {
  noDiagnostics,
  scanDiagnosticFacts,
  SCAN_DIAGNOSTIC_KEYS,
  type ScanDiagnostics,
  type ScanGeometry,
} from "./diagnostics.js";

const GEOMETRY: ScanGeometry = {
  videoWidth: 1920,
  videoHeight: 1080,
  elementWidth: 390,
  elementHeight: 620,
  remPx: 16,
  cropX: 480,
  cropY: 360,
  cropWidth: 960,
  cropHeight: 360,
  canvasWidth: 1600,
  canvasHeight: 600,
};

const FULL: ScanDiagnostics = {
  on: true,
  geometry: GEOMETRY,
  framesSeen: 21,
  framesKept: 8,
  rejected: { too_dark: 3, no_contrast: 1 },
  outOfBucket: 9,
  readings: [
    { ms: 320, expired: false, characters: 12, text: "PURlNA 0NE" },
    { ms: 10_000, expired: true, characters: 0, text: "" },
  ],
  mergedText: "PURlNA 0NE",
  verdict: { worth: false, reason: "too_light" },
};

describe("scanDiagnosticFacts", () => {
  it("dice tutto quello che il pannello promette, una riga per fatto", () => {
    const facts = scanDiagnosticFacts({
      diagnostics: FULL,
      phase: "failed",
      failure: "unreadable",
    });

    expect(facts.map((fact) => fact.key)).toEqual([...SCAN_DIAGNOSTIC_KEYS]);
  });

  it("porta la geometria vera, ingressi compresi", () => {
    const facts = scanDiagnosticFacts({
      diagnostics: FULL,
      phase: "failed",
      failure: "unreadable",
    });
    const value = (key: string) =>
      facts.find((fact) => fact.key === key)?.value;

    // Gli ingressi: è lì che un iPhone in verticale può mentire, non
    // nell'aritmetica del ritaglio.
    expect(value("video")).toBe("1920 × 1080");
    expect(value("element")).toBe("390 × 620");
    expect(value("remPx")).toBe("16");
    expect(value("crop")).toBe("960 × 360 @ 480, 360");
    expect(value("canvas")).toBe("1600 × 600");
  });

  it("dice «non misurata» con una chiave, non con una frase", () => {
    const facts = scanDiagnosticFacts({
      diagnostics: noDiagnostics,
      phase: "idle",
      failure: null,
    });
    const crop = facts.find((fact) => fact.key === "crop");

    expect(crop?.word).toBe("unknown");
    expect(crop?.value).toBe("");
  });

  it("conta i fotogrammi e li divide per motivo di scarto", () => {
    const facts = scanDiagnosticFacts({
      diagnostics: FULL,
      phase: "failed",
      failure: "unreadable",
    });
    const value = (key: string) =>
      facts.find((fact) => fact.key === key)?.value;

    // La contabilità è chiusa: 8 tenuti + 3 bui + 1 vuoto + 9 fuori bucket =
    // 21 visti. Se un fotogramma scompare senza una riga, il pannello ha
    // mentito — ed è lì che nasce la quarta diagnosi inventata.
    expect(value("framesSeen")).toBe("21");
    expect(value("framesKept")).toBe("8");
    expect(value("tooDark")).toBe("3");
    expect(value("noContrast")).toBe("1");
    expect(value("outOfBucket")).toBe("9");
  });

  it("dice di ogni lettura i millisecondi, i caratteri e se è scaduta", () => {
    const facts = scanDiagnosticFacts({
      diagnostics: FULL,
      phase: "failed",
      failure: "unreadable",
    });
    const readings = facts.find((fact) => fact.key === "readings");

    expect(readings?.value).toContain("320");
    expect(readings?.value).toContain("12");
    // La seconda è scaduta, e una lettura tagliata è tempo speso lo stesso.
    expect(readings?.value).toContain("10000");
  });

  it("dice quale regola ha bocciato, come chiave", () => {
    const facts = scanDiagnosticFacts({
      diagnostics: FULL,
      phase: "failed",
      failure: "unreadable",
    });

    expect(facts.find((fact) => fact.key === "verdict")?.word).toBe(
      "too_light",
    );
    expect(facts.find((fact) => fact.key === "phase")?.word).toBe("failed");
    expect(facts.find((fact) => fact.key === "failure")?.word).toBe(
      "unreadable",
    );
  });

  it("non scrive mai una parola nel valore: quelle sono chiavi", () => {
    for (const phase of ["idle", "arming", "collecting"] as const) {
      const facts = scanDiagnosticFacts({
        diagnostics: FULL,
        phase,
        failure: null,
      });
      for (const fact of facts) {
        if (fact.word !== null) expect(fact.value).toBe("");
      }
    }
  });
});

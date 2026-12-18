/**
 * Che nessuno stato possa restare appeso, provato e non promesso.
 *
 * È il difetto che è costato due diagnosi sbagliate: la schermata restava in
 * uno stato in cui nessuno stava facendo niente e nessuno poteva fare niente,
 * e lo diceva con la stessa frase che usava per «sto lavorando». Questo file è
 * la regola scritta dove si definiscono gli stati, non in un commento lontano.
 */
import { describe, expect, it } from "vitest";
import {
  ARM_WINDOW_MS,
  SCAN_PHASES,
  SCAN_PHASE_ESCAPES,
  type ScanPhase,
} from "./scanPhase.js";

describe("ogni fase ha una via d'uscita", () => {
  it("ne elenca una per ogni fase, senza dimenticarne nessuna", () => {
    expect(Object.keys(SCAN_PHASE_ESCAPES).sort()).toEqual(
      [...SCAN_PHASES].sort(),
    );
  });

  /**
   * La regola. Una fase in cui qualcosa è in volo deve finire da sola; una in
   * cui non è in volo niente deve avere un bottone. Nessuna fase può avere né
   * l'una né l'altro: quella è la schermata della segnalazione.
   */
  it("dà a ogni fase una scadenza o un bottone", () => {
    for (const phase of SCAN_PHASES) {
      const exit = SCAN_PHASE_ESCAPES[phase];
      expect(
        exit.deadlineMs !== null || exit.userExit !== null,
        `la fase «${phase}» non finisce da sola e non si può lasciare`,
      ).toBe(true);
    }
  });

  it("dà un bottone a ogni fase che non finisce da sola", () => {
    const waiting: readonly ScanPhase[] = [
      "arming",
      "collecting",
      "recognising",
    ];
    for (const phase of SCAN_PHASES) {
      const exit = SCAN_PHASE_ESCAPES[phase];
      if (waiting.includes(phase)) {
        expect(exit.deadlineMs).not.toBeNull();
      } else {
        expect(exit.userExit).not.toBeNull();
      }
    }
  });
});

/**
 * La fase di avvio, chiesta dall'utente: «L'analisi partirà a breve…», e dopo
 * circa un secondo il conto dei cinque.
 *
 * Serve a dare il tempo di inquadrare prima che i secondi comincino a contare,
 * e non è una pausa in cui non succede niente: la fotocamera è aperta e il
 * lettore di codici gira, quindi un codice può vincere anche qui.
 */
describe("la fase di avvio", () => {
  it("sta nel giro, prima della raccolta", () => {
    expect(SCAN_PHASES).toContain("arming");
    expect(SCAN_PHASES.indexOf("arming")).toBeLessThan(
      SCAN_PHASES.indexOf("collecting"),
    );
  });

  it("finisce da sé, dopo il secondo che le è stato dato", () => {
    expect(SCAN_PHASE_ESCAPES.arming.deadlineMs).toBe(ARM_WINDOW_MS);
    expect(ARM_WINDOW_MS).toBeGreaterThan(0);
  });
});

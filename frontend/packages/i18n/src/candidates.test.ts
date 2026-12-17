/**
 * Una proposta sola non è una scelta fra tante, e non si chiede allo stesso modo.
 *
 * Il caso nasce dalla regola della certezza per provenienza: un prodotto
 * riconosciuto leggendo il fronte della confezione o scrivendone il nome arriva
 * **sempre** come proposta, anche quando ce n'è una sola e combacia parola per
 * parola. Con «Quale di questi è il tuo prodotto?» sopra un elenco di uno, la
 * domanda sembra un difetto.
 */
import { describe, expect, it } from "vitest";
import {
  lookupCandidatesDescription,
  lookupCandidatesTitle,
} from "./text/lookup.js";

describe("la domanda sopra i candidati", () => {
  it("chiede di uno solo quando il prodotto proposto è uno", () => {
    expect(lookupCandidatesTitle(1)).toBe("È questo il prodotto che cerchi?");
  });

  it("chiede di scegliere quando i prodotti proposti sono più d'uno", () => {
    expect(lookupCandidatesTitle(3)).toBe("Quale di questi è il tuo prodotto?");
  });

  it("al singolare dice la via d'uscita, perché è l'unica che resta", () => {
    // Con tre proposte la via d'uscita è evidente: ce n'è una che si sceglie.
    // Con una sola, chi legge deve sapere che dire di no non è un vicolo cieco.
    expect(lookupCandidatesDescription(1)).toContain("cerchiamo ancora");
  });
});

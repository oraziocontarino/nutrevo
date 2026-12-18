/**
 * The second guard, on the text rather than on the picture.
 *
 * A still frame is cheap to read and the reading is free. What is not free is the
 * refinement behind it, and two readings of the same unmoved box are the same
 * reading — so the only question this file answers is whether what the reader just
 * produced could possibly buy anything we do not already have.
 */
import { describe, expect, it } from "vitest";
import { isWorthRefining, refineVerdict } from "./textGate.js";

const LABEL = "PURlNA 0NE ADUIT CHICKEN crocchette gatto";

describe("isWorthRefining", () => {
  it("sends the first reading that carries a brand and a name", () => {
    expect(isWorthRefining(LABEL, null)).toBe(true);
  });

  it("refuses a reading too short to carry anything", () => {
    expect(isWorthRefining("ADUIT", null)).toBe(false);
    expect(isWorthRefining("", null)).toBe(false);
  });

  it("refuses a reading of one word, however long", () => {
    // A brand with no product, or a product with no brand, is not a search.
    expect(isWorthRefining("SUPERPREMIUMCROCCHETTE", null)).toBe(false);
  });

  it("refuses a reading that only gained a comma", () => {
    // The case this guard is named for: the same box, read again, one character
    // of punctuation different. It is not new text and must not be paid for.
    expect(isWorthRefining(`${LABEL},`, LABEL)).toBe(false);
  });

  it("refuses a reading that only changed its spacing and case", () => {
    expect(
      isWorthRefining("purlna  0ne\n aduit chicken crocchette gatto", LABEL),
    ).toBe(false);
  });

  it("refuses the very same reading", () => {
    expect(isWorthRefining(LABEL, LABEL)).toBe(false);
  });

  it("sends a reading that has genuinely gained words", () => {
    // The framing improved and three more words came into view: that can buy a
    // better answer than the one we have.
    expect(
      isWorthRefining(
        `${LABEL} STERILISED ricco di salmone 1,5 kg formato risparmio`,
        LABEL,
      ),
    ).toBe(true);
  });

  it("sends a reading of a different box", () => {
    expect(isWorthRefining("MONGE BWILD ADULT salmone e riso", LABEL)).toBe(
      true,
    );
  });

  it("refuses a reading that got substantially shorter but says nothing new", () => {
    // Fewer words, all of them ones we already sent: the framing slipped and we
    // know less than before. Paying again to learn less is the worst trade there
    // is, so a subset is never worth sending.
    expect(isWorthRefining("PURlNA 0NE ADUIT", LABEL)).toBe(false);
  });
});

/**
 * Lo stesso giudizio, con il motivo attaccato.
 *
 * `isWorthRefining` risponde sì o no, e per un anno è bastato. Non basta più da
 * quando il pannello di diagnostica deve dire a chi guarda il suo schermo
 * **quale** regola ha bocciato la sua lettura: «non è venuto fuori niente» e
 * «sono venute fuori due parole di quattro lettere» sono due diagnosi diverse,
 * e dal di fuori si vedevano uguali. Il verdetto non cambia il comportamento:
 * questi casi sono gli stessi di sopra, letti dall'altro lato.
 */
describe("refineVerdict", () => {
  it("dice di sì senza motivi, quando la lettura vale", () => {
    expect(refineVerdict(LABEL, null)).toEqual({ worth: true });
  });

  it("distingue «poche parole» da «troppo poca roba»", () => {
    expect(refineVerdict("ADUIT", null)).toEqual({
      worth: false,
      reason: "too_few_words",
    });
    expect(refineVerdict("SUPERPREMIUMCROCCHETTE", null)).toEqual({
      worth: false,
      reason: "too_few_words",
    });
    // Due parole ci sono, ma pesano nove lettere in tutto: il muro è l'altro.
    expect(refineVerdict("ab cde", null)).toEqual({
      worth: false,
      reason: "too_light",
    });
  });

  it("dice quando la lettura non aggiunge niente a quella già pagata", () => {
    expect(refineVerdict(`${LABEL},`, LABEL)).toEqual({
      worth: false,
      reason: "nothing_new",
    });
  });

  it("risponde esattamente quello che risponde il booleano", () => {
    const cases: readonly (readonly [string, string | null])[] = [
      [LABEL, null],
      ["ADUIT", null],
      ["", null],
      ["SUPERPREMIUMCROCCHETTE", null],
      [`${LABEL},`, LABEL],
      [LABEL, LABEL],
      ["MONGE BWILD ADULT salmone e riso", LABEL],
      ["PURlNA 0NE ADUIT", LABEL],
    ];

    for (const [text, lastSent] of cases) {
      expect(refineVerdict(text, lastSent).worth).toBe(
        isWorthRefining(text, lastSent),
      );
    }
  });
});

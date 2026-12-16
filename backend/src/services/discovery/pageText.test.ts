/**
 * The crop: where step 5 stops being expensive.
 *
 * Two things are proved, and they are the two that cost money when they are wrong.
 * **What reaches the model is the window and nothing else**, under a hard ceiling,
 * however long the page is. And **a page with no composition on it is never sent at
 * all** — a call that cannot succeed is pure cost.
 */
import { describe, expect, it } from "vitest";
import {
  CROP_SEPARATOR,
  MAX_CROP_CHARS,
  cropAroundKeywords,
  htmlToText,
  petFoodPageEvidence,
} from "./pageText.js";

/** A page of the size a real product page is, with the panel buried in the middle. */
function aLongPage(): string {
  const filler = "Spedizione gratuita sopra i 49 euro. ".repeat(1200);
  return `<html><head><style>.a{color:red}</style></head><body>
    <nav>${filler}</nav>
    <script>window.dataLayer = [{"price": 42}];</script>
    <h2>Composizione</h2>
    <p>Carne fresca di pollo (32%), riso integrale, grasso di pollo, polpa di barbabietola.</p>
    <h2>Componenti analitici</h2>
    <p>Proteina grezza 28%, grassi grezzi 15%.</p>
    <footer>${filler}</footer>
  </body></html>`;
}

describe("htmlToText", () => {
  it("drops scripts and styles rather than turning them into words", () => {
    const text = htmlToText(aLongPage());

    expect(text).not.toContain("dataLayer");
    expect(text).not.toContain("color:red");
    expect(text).toContain("Composizione");
  });

  it("decodes the entities a product page actually uses", () => {
    expect(htmlToText("<p>Carne &amp; pesce&nbsp;30&#37;</p>")).toBe(
      "Carne & pesce 30%",
    );
  });
});

describe("cropAroundKeywords", () => {
  it("sends the window and not the page, under the hard ceiling", () => {
    const text = htmlToText(aLongPage());
    const cropped = cropAroundKeywords(text);

    expect(cropped).not.toBeNull();
    expect(cropped?.length).toBeLessThanOrEqual(MAX_CROP_CHARS);

    // The arithmetic that justifies the whole file: a page of tens of thousands of
    // characters becomes a window of a few thousand.
    expect(text.length).toBeGreaterThan(20_000);
    expect(cropped?.length).toBeLessThan(text.length / 5);

    // And the answer is still inside it.
    expect(cropped).toContain("Carne fresca di pollo");
    expect(cropped).toContain("Proteina grezza 28%");
  });

  it("does not send the navigation and the footer it cropped away", () => {
    const cropped = cropAroundKeywords(htmlToText(aLongPage())) ?? "";
    const noise = cropped.split("Spedizione gratuita").length - 1;

    // The margin on either side of the window carries a few dozen lines of it, which
    // is the point of having a margin; the twelve hundred copies do not come through.
    expect(noise).toBeLessThan(100);
  });

  it("marks where it cut, so the model does not read two windows as one sentence", () => {
    const cropped = cropAroundKeywords(
      `Composizione: pollo, riso.${"x".repeat(5000)}Additivi: vitamina E.`,
    );

    expect(cropped).toContain(CROP_SEPARATOR.trim());
  });

  it("answers null for a page with no composition on it, so no call is made", () => {
    // The single biggest saving in the chain: most pages a search returns are not
    // product pages, and none of them is worth a token.
    expect(
      cropAroundKeywords(
        htmlToText(
          "<html><body><h1>Carrello</h1><p>Il tuo carrello è vuoto.</p></body></html>",
        ),
      ),
    ).toBeNull();
  });
});

/**
 * Il secondo cancello: una composizione non è una composizione di mangime.
 *
 * È il cancello che costa meno di tutti, perché sta prima della chiamata. Lo schema
 * dell'estrazione **obbliga** il modello a scrivere `species`, quindi su una pagina
 * di biscotti risponderebbe `dog` e quel `dog` finirebbe in catalogo come un fatto:
 * l'unico modo di non avere quella risposta è non fare la domanda.
 */
describe("petFoodPageEvidence", () => {
  it("passa una pagina di mangime: il pannello del mangime basta da solo", () => {
    const evidence = petFoodPageEvidence(
      "Composizione: carne fresca di pollo (32%), riso. Componenti analitici: proteina grezza 32%.",
    );

    expect(evidence.looksLikePetFood).toBe(true);
    expect(evidence.matched).toContain("analytical_panel");
  });

  it("passa una pagina che parla di cani e di crocchette", () => {
    expect(
      petFoodPageEvidence(
        "Crocchette per cani adulti di taglia media. Ingredienti: pollo, riso.",
      ).looksLikePetFood,
    ).toBe(true);
  });

  it("ferma una pagina di cibo per persone con una lista di ingredienti perfetta", () => {
    const evidence = petFoodPageEvidence(
      "Biscotti frollini al burro. Ingredienti: farina di frumento, burro (22%), zucchero, uova. Valori nutrizionali per 100 g: proteine 7 g.",
    );

    expect(evidence.looksLikePetFood).toBe(false);
    expect(evidence.matched).toEqual([]);
  });

  it("ferma una pagina di lampadina che pure dice «composizione»", () => {
    expect(
      petFoodPageEvidence(
        "Lampadina LED E27 9W. Composizione del prodotto: policarbonato, alluminio, vetro opalino.",
      ).looksLikePetFood,
    ).toBe(false);
  });

  it("non si fa ingannare da una parola dentro un'altra parola", () => {
    // `cat` sta dentro `delicato` e dentro `catalogo`, `pet` dentro `petto`: una
    // prova che scatta per una coincidenza non ferma niente e lo fa credere.
    const evidence = petFoodPageEvidence(
      "Petto di pollo delicato. Vedi il catalogo completo. Ingredienti: petto di pollo, sale.",
    );

    expect(evidence.matched).toEqual([]);
    expect(evidence.looksLikePetFood).toBe(false);
  });

  it("pretende due prove indipendenti quando nessuna è forte", () => {
    // Una sola parola debole non basta: «gatto» capita per caso su una pagina
    // qualsiasi, e un cancello che si apre per un caso non è un cancello.
    const one = petFoodPageEvidence(
      "La ricetta della nonna, quella che piaceva anche al gatto. Ingredienti: farina, uova.",
    );
    expect(one.looksLikePetFood).toBe(false);

    const two = petFoodPageEvidence(
      "Alimento per gatti sterilizzati. Ingredienti: pollo.",
    );
    expect(two.looksLikePetFood).toBe(true);
  });
});

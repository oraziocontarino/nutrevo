/**
 * La riga dei tempi, quella che la persona può leggere ad alta voce.
 *
 * Esiste perché due diagnosi di questa schermata sono state sbagliate, e tutt'e
 * due per lo stesso motivo: nessuno aveva mai misurato quanto dura una lettura
 * su un telefono vero. Chiedere a chi segnala di aprire gli strumenti da
 * sviluppatore su un iPhone non è una richiesta: è un no.
 *
 * Qui si prova che la riga dice numeri e nient'altro — mai una parola di quello
 * che la fotocamera ha visto.
 */
import { describe, expect, it } from "vitest";
import { formatScanTimings } from "./scanTimings.js";

describe("formatScanTimings", () => {
  it("non dice niente finché non c'è niente da dire", () => {
    expect(
      formatScanTimings({
        prepareMs: null,
        reads: 0,
        lastReadMs: null,
        longestReadMs: null,
        expiredReads: 0,
      }),
    ).toBeNull();
  });

  it("dice la preparazione in secondi", () => {
    expect(
      formatScanTimings({
        prepareMs: 8_412,
        reads: 0,
        lastReadMs: null,
        longestReadMs: null,
        expiredReads: 0,
      }),
    ).toBe("Lettore pronto in 8,4 s");
  });

  it("aggiunge la lettura più lunga e quante ne sono scadute", () => {
    expect(
      formatScanTimings({
        prepareMs: 1_200,
        reads: 3,
        lastReadMs: 2_000,
        longestReadMs: 21_000,
        expiredReads: 2,
      }),
    ).toBe(
      "Lettore pronto in 1,2 s · 3 letture, la più lunga 21 s · 2 scadute",
    );
  });

  it("al singolare dice «1 lettura» e tace sulle scadute se non ce ne sono", () => {
    expect(
      formatScanTimings({
        prepareMs: 900,
        reads: 1,
        lastReadMs: 1_100,
        longestReadMs: 1_100,
        expiredReads: 0,
      }),
    ).toBe("Lettore pronto in 0,9 s · 1 lettura, la più lunga 1,1 s");
  });
});

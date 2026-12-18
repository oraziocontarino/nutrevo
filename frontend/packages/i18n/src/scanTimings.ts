/**
 * Quanto ci ha messo questo telefono, detto a chi lo tiene in mano.
 *
 * ## Perché una riga di numeri sta su una schermata
 *
 * Perché la scansione del fronte è stata diagnosticata male due volte, e tutt'e
 * due le volte per lo stesso motivo: l'accuratezza della lettura era misurata su
 * ventiquattro confezioni sintetiche, la **durata** non era misurata da nessuna
 * parte — men che meno su un telefono, che è l'unica macchina su cui tutto
 * questo gira. Chiedere a chi segnala di aprire gli strumenti da sviluppatore su
 * un iPhone non è una richiesta, è un no; quindi i numeri vanno dove li legge.
 *
 * ## Le regole a cui obbedisce
 *
 *  - **solo durate e conteggi.** Mai una parola di quello che la fotocamera ha
 *    visto: dai millisecondi non si ricava che cosa qualcuno stava inquadrando,
 *    e questa riga è il motivo per cui la misura si poteva fare senza mandare
 *    via né l'immagine né il testo;
 *  - **niente codici, niente gergo**: secondi, con un decimale, come li legge
 *    chiunque;
 *  - **tace quando non ha niente**: prima che il lettore sia stato chiesto non
 *    c'è nessuna misura, e una riga di zeri sarebbe rumore.
 *
 * La forma in ingresso è dichiarata qui e non importata: `i18n` è una foglia e
 * non conosce `business-logic` (CLAUDE.md, «La direzione delle dipendenze»). È
 * la app a cucire le due cose, e il typecheck della app è dove ci si accorge se
 * smettono di combaciare.
 */
import { formatInteger, formatNumber } from "./numbers.js";

/** Le misure di una scansione, come la app le passa. */
export interface ScanTimingsView {
  readonly prepareMs: number | null;
  readonly reads: number;
  readonly lastReadMs: number | null;
  readonly longestReadMs: number | null;
  readonly expiredReads: number;
}

/** Millisecondi in secondi, con un decimale: «8,4 s». */
function seconds(ms: number): string {
  return `${formatNumber(Math.round(ms / 100) / 10)} s`;
}

/**
 * La riga, o `null` quando non c'è ancora niente di misurato.
 *
 * Tre pezzi, separati da un punto in mezzo: la preparazione, le letture con la
 * più lunga, e — solo se ce ne sono state — quante la scadenza ne ha tagliate.
 * L'ultimo pezzo è quello che distingue «è lento» da «non finisce mai», che da
 * fuori si somigliano e che vogliono due rimedi opposti.
 */
export function formatScanTimings(timings: ScanTimingsView): string | null {
  if (timings.prepareMs === null) return null;

  const parts = [`Lettore pronto in ${seconds(timings.prepareMs)}`];

  if (timings.reads > 0 && timings.longestReadMs !== null) {
    parts.push(
      `${formatInteger(timings.reads)} ${
        timings.reads === 1 ? "lettura" : "letture"
      }, la più lunga ${seconds(timings.longestReadMs)}`,
    );
  }

  if (timings.expiredReads > 0) {
    parts.push(`${formatInteger(timings.expiredReads)} scadute`);
  }

  return parts.join(" · ");
}

/** Why an alternative is proposed, and where a history entry came from. */
import type { AlternativeReason, HistorySource } from "@nutrevo/contracts";

export const alternativeReasons: Readonly<Record<AlternativeReason, string>> = {
  higher_score: "Punteggio migliore",
  fewer_additives: "Meno additivi",
  lower_energy: "Meno calorico",
  better_protein: "Fonte proteica migliore",
  same_brand: "Stessa marca",
};

export const historySources: Readonly<Record<HistorySource, string>> = {
  scan: "Scansione",
  search: "Ricerca",
  link: "Collegamento",
};

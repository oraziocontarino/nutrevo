/** The words of an additive: its family, how risky it is, and its card. */
import type { AdditiveCategory, AdditiveRisk } from "@nutrevo/contracts";

export const additiveCategories: Readonly<Record<AdditiveCategory, string>> = {
  flavour: "Aromatizzante",
  colour: "Colorante",
  preservative: "Conservante",
  antioxidant: "Antiossidante",
  emulsifier: "Emulsionante",
  sweetener: "Dolcificante",
  thickener: "Addensante",
  other: "Altro",
};

export const additiveRisks: Readonly<Record<AdditiveRisk, string>> = {
  none: "Nessun rischio noto",
  limited: "Rischio limitato",
  moderate: "Rischio moderato",
  high: "Rischio elevato",
};

/**
 * The card of an additive, by the `descriptionKey` the contract carries. An open
 * list, not an enum: the catalogue grows without a contract change, and an
 * additive we have no text for still shows its risk.
 */
export const additiveDescriptions: Readonly<Record<string, string>> = {
  "additive.e320":
    "Antiossidante di sintesi usato per conservare i grassi. In alcuni paesi è limitato nel cibo per l'uomo.",
  "additive.e321":
    "Antiossidante di sintesi, spesso usato insieme al BHA per lo stesso scopo.",
  "additive.e171":
    "Colorante bianco. Non aggiunge nulla al valore nutritivo dell'alimento.",
  "additive.artificial_flavour":
    "Aroma di sintesi, aggiunto per rendere l'alimento più appetibile.",
  "additive.added_sweetener":
    "Dolcificante aggiunto: rende l'alimento più appetibile, non più nutriente.",
};

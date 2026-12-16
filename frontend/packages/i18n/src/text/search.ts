/**
 * «Cerca»: the catalogue, and the way out of it when the catalogue is empty.
 *
 * None of these lines names the web or the AI any more. They used to: «Cerca sul
 * web con l'AI», «lo cerchiamo sul web». Both were a promise about machinery —
 * one that is not kept at all while no licence is configured, and one the reader
 * has no way of checking when it is. What a reader needs to know is that we will
 * go and look for a product we do not have, and that it takes a while; by what
 * means is our business.
 */
export const search = {
  title: "Cerca un prodotto",
  fieldLabel: "Cerca un prodotto",
  placeholder: "Marca, nome o codice a barre",
  clear: "Cancella la ricerca",
  description: "Scrivi almeno due caratteri.",
  resultsLabel: "Risultati della ricerca",
  searching: "Sto cercando",
  emptyTitle: "Nessun prodotto a catalogo",
  emptyDescription:
    "Non abbiamo questo prodotto, ma possiamo cercarlo e valutarlo per te.",
  startAiLookup: "Cercalo e valutalo per me",
  idleTitle: "Che cosa dai da mangiare?",
  idleDescription:
    "Cerca per marca o per nome. Se il prodotto non è a catalogo, possiamo cercarlo per te.",
} as const;

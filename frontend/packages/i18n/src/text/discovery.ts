/** «Alternative» and «Classifiche»: the two readings of the catalogue. */
export const alternatives = {
  title: "Alternative",
  forProduct: "Alternative a",
  description:
    "Prodotti della stessa categoria e per lo stesso animale, con un voto migliore.",
  listLabel: "Prodotti alternativi",
  emptyTitle: "Nessuna alternativa",
  emptyDescription:
    "Non abbiamo trovato di meglio nella stessa categoria. Non è poco.",
  pickTitle: "Scegli un prodotto",
  pickDescription:
    "Le alternative partono da un prodotto: aprine uno dalla ricerca o dalla cronologia.",
  goToSearch: "Vai alla ricerca",
  loading: "Caricamento delle alternative",
} as const;

export const rankings = {
  title: "Classifiche",
  description: "Le categorie con almeno un prodotto valutato.",
  listLabel: "Categorie",
  productCount: "prodotti valutati",
  emptyTitle: "Nessuna classifica",
  emptyDescription: "Non c'è ancora abbastanza materiale per una classifica.",
  loading: "Caricamento delle classifiche",
  backToCategories: "Tutte le classifiche",
  entriesLabel: "Classifica",
  rankingEmptyTitle: "Classifica vuota",
  rankingEmptyDescription: "Questa categoria non ha ancora prodotti valutati.",
} as const;

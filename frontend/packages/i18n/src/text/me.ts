/** What belongs to the reader: history, favourites, dietary preferences. */
export const history = {
  title: "Cronologia",
  description: "I prodotti che hai guardato, dal più recente.",
  listLabel: "Prodotti guardati",
  remove: "Togli dalla cronologia",
  emptyTitle: "Cronologia vuota",
  emptyDescription: "Qui finiscono i prodotti che apri.",
  loading: "Caricamento della cronologia",
} as const;

export const favorites = {
  title: "Preferiti",
  description: "I prodotti che hai messo da parte.",
  listLabel: "Prodotti preferiti",
  emptyTitle: "Nessun preferito",
  emptyDescription: "Apri un prodotto e mettilo fra i preferiti.",
  loading: "Caricamento dei preferiti",
} as const;

export const preferences = {
  title: "Preferenze alimentari",
  description:
    "Le preferenze filtrano e ordinano quello che ti mostriamo. Non cambiano il voto di un prodotto.",
  speciesLabel: "Animale",
  speciesPlaceholder: "Nessuna preferenza",
  lifeStageLabel: "Fase di vita",
  lifeStagePlaceholder: "Nessuna preferenza",
  avoidTitle: "Ingredienti da evitare",
  avoidLabel: "Famiglie di ingredienti da evitare",
  riskLabel: "Segnala gli additivi più rischiosi di",
  riskPlaceholder: "Non segnalare nessun additivo",
  save: "Salva le preferenze",
  saving: "Salvataggio in corso",
  savedTitle: "Preferenze salvate",
  loading: "Caricamento delle preferenze",
} as const;

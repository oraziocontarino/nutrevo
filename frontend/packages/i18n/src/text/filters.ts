/**
 * Il foglio dei filtri del catalogo.
 *
 * Le pastiglie Cane e Gatto restano sempre in vista e prendono il loro nome da
 * `translate.species`; qui ci sono il titolo del foglio, i nomi dei gruppi e i comandi.
 * I valori dentro ogni gruppo li traducono `translate.productForm`,
 * `translate.lifeStage`, `translate.category` e `translate.productTarget`: una parola
 * sola per ogni valore del contratto, e questo file non la ripete.
 */
import { formatInteger } from "../numbers.js";

/** Scritto una volta: `filters.openLabel` lo rilegge, e un `as const` non può
 * riferirsi a sé stesso senza che il tipo diventi circolare. */
const title = "Filtri";

export const filters = {
  /** L'etichetta del bottone che apre il foglio, e il titolo del foglio stesso. */
  title,
  /** Accanto al bottone quando qualche filtro è attivo: «Filtri (3)». */
  activeCount: "Filtri attivi",
  groups: {
    species: "Animale",
    lifeStage: "Età",
    form: "Tipo",
    targets: "Esigenze",
  },
  /** Il gruppo delle categorie: c'è nel foglio, non nelle pastiglie. */
  categoryGroup: "Categoria",
  clear: "Azzera",
  /** Quando il server non ha ancora risposto e il numero non si sa. */
  showResultsUnknown: "Mostra i risultati",
  /** La stessa frase di `showResultsLabel`, raggiungibile da `it.filters`: così uno
   * schermo che ha già il dizionario non importa anche la funzione. */
  showResults: (count: number): string => showResultsLabel(count),
  empty: "Nessun filtro attivo",
  noResults: "Nessun prodotto con questi filtri. Prova a toglierne qualcuno.",
  /**
   * Il nome accessibile del bottone che apre il foglio. La pastiglia col numero
   * dice «3» a chi guarda; a chi ascolta il numero va detto per intero, altrimenti
   * il bottone si annuncia «Filtri 3» e quel 3 non significa niente.
   */
  openLabel: (activeCount: number): string =>
    activeCount === 0
      ? title
      : activeCount === 1
        ? `${title}, 1 filtro attivo`
        : `${title}, ${formatInteger(activeCount)} filtri attivi`,
  /**
   * Quello che la regione viva annuncia quando l'elenco cambia: chi usa un lettore
   * di schermo tocca una pastiglia e altrimenti non sa che è successo qualcosa.
   */
  resultsCount: (count: number): string =>
    count === 1
      ? `${formatInteger(count)} risultato`
      : `${formatInteger(count)} risultati`,
  /**
   * Il filtro dedotto dalle preferenze alimentari, detto ad alta voce.
   *
   * Applicarlo in silenzio sarebbe peggio di non applicarlo: chi non capisce perché
   * mancano dei risultati dà la colpa all'applicazione, non alle proprie preferenze.
   */
  fromPreferences: (speciesLabel: string): string =>
    `Filtrato per ${speciesLabel}, dalle tue preferenze.`,
  /** Il modo di toglierlo in un tocco, accanto alla riga qui sopra. */
  removeFromPreferences: "Togli questo filtro",
} as const;

/**
 * «Mostra 42 risultati», «Mostra 1 risultato».
 *
 * Sta qui e non nei due schermi perché il singolare è una regola della lingua, non
 * della piattaforma: scritta due volte, prima o poi diverge in una delle due.
 */
export function showResultsLabel(count: number): string {
  return count === 1
    ? `Mostra ${formatInteger(count)} risultato`
    : `Mostra ${formatInteger(count)} risultati`;
}

/**
 * Le frasi che compaiono sotto un campo sbagliato.
 *
 * I contratti non le conoscono: uno schema Zod scrive una **chiave**
 * (`VALIDATION_MESSAGE_KEYS`) e la frase nasce qui, come ogni altra parola
 * dell'interfaccia. Vale per quello che il browser rifiuta da solo e per quello che
 * il server rifiuta con un `422`: la stessa chiave, la stessa frase.
 *
 * Una voce è una **funzione** perché alcune frasi portano dentro un numero — «almeno
 * 8 caratteri» — e quel numero è `params`, non testo. Le altre lo ignorano.
 *
 * Il ripiego è `value.invalid`: una frase generica **in italiano**. Una chiave che
 * questa applicazione non conosce finisce lì, perché un messaggio vago è un piccolo
 * difetto e una frase in inglese in faccia a una persona è il difetto che questo
 * dizionario chiude.
 */
import type {
  ValidationMessageKey,
  ValidationMessageParams,
} from "@nutrevo/contracts";

/** Una frase, con dentro il limite che il valore non ha rispettato. */
export type ValidationPhrase = (params: ValidationMessageParams) => string;

/** Il numero di un limite, quando c'è; altrimenti la frase lo tace. */
function count(value: number | undefined, one: string, many: string): string {
  if (value === undefined) {
    return "";
  }
  return value === 1 ? ` 1 ${one}` : ` ${String(value)} ${many}`;
}

export const validationMessages: Readonly<
  Record<ValidationMessageKey, ValidationPhrase>
> = {
  // Testo
  "string.required": () => "Questo campo è obbligatorio.",
  "string.tooShort": (params) =>
    `Serve qualcosa di più lungo: almeno${count(params.minimum, "carattere", "caratteri")}.`,
  "string.tooLong": (params) =>
    `È troppo lungo: al massimo${count(params.maximum, "carattere", "caratteri")}.`,
  "string.email": () => "Questo non è un indirizzo email valido.",
  "string.url": () => "Questo non è un indirizzo web valido.",
  "string.isoDateTime": () => "Questa non è una data valida.",
  "string.pattern": () => "Questo valore non è scritto nel modo giusto.",
  // Numeri
  "number.required": () => "Scrivi un numero.",
  "number.integer": () => "Serve un numero intero.",
  "number.positive": () => "Serve un numero maggiore di zero.",
  "number.tooSmall": (params) =>
    params.minimum === undefined
      ? "Questo numero è troppo basso."
      : `Il valore minimo è ${String(params.minimum)}.`,
  "number.tooLarge": (params) =>
    params.maximum === undefined
      ? "Questo numero è troppo alto."
      : `Il valore massimo è ${String(params.maximum)}.`,
  // Elenchi e scelte
  "array.required": () => "Scegline almeno uno.",
  "array.tooFew": (params) =>
    params.minimum === undefined
      ? "Scegline di più."
      : `Scegline almeno ${String(params.minimum)}.`,
  "array.tooMany": (params) =>
    params.maximum === undefined
      ? "Ne hai scelti troppi."
      : `Puoi sceglierne al massimo ${String(params.maximum)}.`,
  "enum.invalid": () => "Scegli una delle opzioni proposte.",
  // Ripieghi
  "value.required": () => "Questo campo è obbligatorio.",
  "value.invalid": () => "Questo valore non va bene.",
  // Regole del dominio
  "auth.currentPassword.required": () => "Scrivi la password che usi adesso.",
  "auth.redirectUri.unknown": () =>
    "Questo indirizzo di ritorno non è fra quelli ammessi.",
  "lookup.query.empty": () => "Scrivi un nome o inquadra un codice a barre.",
  "pet.birthDate.shape": () =>
    "Scrivi la data come 2019-05-14, 2019-05 oppure 2019.",
  "pet.birthDate.malformed": () => "Questo giorno non esiste sul calendario.",
  "pet.birthDate.future": () => "La data di nascita non può essere nel futuro.",
  "pet.birthDate.tooOld": () =>
    "Nessun animale ha più di quarant'anni: controlla l'anno.",
  "pet.species.required": () => "Scegli se è un cane o un gatto.",
  "pet.targets.duplicate": () =>
    "Ogni esigenza si può indicare una volta sola.",
  "pet.weight.notANumber": () => "Scrivi il peso in chili, per esempio 4,5.",
  "product.barcode.digits": () => "Il codice a barre è fatto di sole cifre.",
  "product.recipe.order": () =>
    "Gli ingredienti vanno numerati da 1 nell'ordine dell'etichetta, senza salti.",
  "product.targets.unknown": () =>
    "Una di queste esigenze non è fra quelle previste.",
  "productAdmin.edit.empty": () => "Una modifica cambia almeno un campo.",
  "productAdmin.gtin.checkDigit": () =>
    "L'ultima cifra non torna con le altre: ricontrolla il numero stampato sotto il codice a barre.",
  "productAdmin.sources.required": () =>
    "Indica da dove arriva il dato: l'indirizzo di una pagina, oppure il negozio e il giorno.",
  "productAdmin.recipe.notPetFood": () =>
    "Quello che abbiamo letto non sembra cibo per cani o gatti: controlla la composizione.",
  "productAdmin.url.http": () =>
    "Incolla l'indirizzo della pagina del prodotto, che inizia per http o https.",
  "productAdmin.url.noComposition": () =>
    "Su quella pagina non c'è una composizione da leggere.",
  "productAdmin.url.notPetFood": () =>
    "Quella pagina non parla di cibo per cani o gatti.",
  "productAdmin.url.unreadable": () =>
    "Quella pagina non si è riuscita a leggere: prova con l'indirizzo pubblico della scheda prodotto.",
  "productReport.note.required": () =>
    "Per chiudere una segnalazione serve una nota che dica perché.",
};

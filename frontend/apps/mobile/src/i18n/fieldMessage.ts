/**
 * La frase sotto un campo sbagliato: dove le due metà si incontrano.
 *
 * `business-logic` decide **quale** messaggio (`fieldMessageOf`), `@nutrevo/i18n`
 * sa **come si dice** (`translate`), e nessuno dei due conosce l'altro: è la
 * direzione delle dipendenze del progetto, e il punto di cucitura è l'app. Questo
 * file è quel punto, uno solo, chiamato da ogni schermata.
 *
 * Il messaggio non arriva mai come testo: è una chiave, sia che l'abbia scelta lo
 * schema nel browser sia che l'abbia mandata il server in un `422`. Una chiave che
 * non conosciamo diventa una frase generica italiana, mai l'inglese di Zod.
 */
import { fieldMessageOf } from "@nutrevo/business-logic";
import { translate } from "./it";

/** Il testo da mostrare sotto il campo, o niente quando il campo è a posto. */
export function fieldMessage(
  error: { message?: string | undefined; type?: string | number } | undefined,
): string | undefined {
  const source = fieldMessageOf(error);
  if (source === undefined) {
    return undefined;
  }
  return source.kind === "validation"
    ? translate.validation(source.key, source.params)
    : translate.problemCode(source.code);
}

/**
 * Le proprietà del messaggio d'errore, da spargere su un campo.
 *
 * `errorMessage` è una proprietà facoltativa e `exactOptionalPropertyTypes` è
 * acceso: passarle `undefined` non compila, e scrivere il ternario sul posto
 * costringerebbe a chiamare `fieldMessage` due volte, cosa che il compilatore non
 * riesce a restringere. Qui si chiama una volta sola.
 */
export function fieldMessageProps(
  error: { message?: string | undefined; type?: string | number } | undefined,
): { errorMessage?: string } {
  const message = fieldMessage(error);
  return message === undefined ? {} : { errorMessage: message };
}

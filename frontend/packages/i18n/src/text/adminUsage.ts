/**
 * The counter of what the outside services cost us, inside the administration panel.
 *
 * **Every sentence here is about our own bookkeeping.** Neither Cerebras nor Exa
 * publishes a balance we can ask for, so nothing below says «resta» about the
 * provider's credit: «resta» is only ever said of a budget that somebody wrote in the
 * configuration. The disclaimer is the sentence the whole section hangs on — it is
 * said once, at the top, in words a person who does not know what a ledger is can
 * follow.
 *
 * The refusal is worded by what we know. When Exa answers that the credit is over
 * (402), we say the credit is over. When the model's provider turns us away we do not
 * know whether it is the credit or a limit of use, and the sentence says exactly that.
 */
import type { UsageExhaustionKind, UsageService } from "@nutrevo/contracts";
import { formatDateTime, formatUsd, usageMonthLabel } from "../numbers.js";

/** The name of each service, as an administrator says it. */
const serviceNames: Readonly<Record<UsageService, string>> = {
  ai: "Il modello di linguaggio",
  search: "La ricerca sul web",
};

/** «del modello», «della ricerca»: the form a sentence about the provider needs. */
const serviceNamesOf: Readonly<Record<UsageService, string>> = {
  ai: "del modello di linguaggio",
  search: "della ricerca sul web",
};

export const adminUsage = {
  tabLabel: "Consumi",
  title: "Quanto stiamo spendendo",
  loading: "Caricamento dei consumi",
  monthLabel: "Mese in corso",
  monthName: (month: string): string => usageMonthLabel(month),
  /**
   * The sentence that qualifies the number. It says three things and nothing else:
   * whose count it is, when it starts again, and where the real balance is.
   */
  disclaimerTitle: "Questi sono i nostri conti, non il saldo del fornitore",
  disclaimer:
    "Le cifre qui sotto le contiamo noi: sommiamo le chiamate che il nostro sistema ha registrato, e non è il saldo di nessun fornitore. Se il database viene ripulito ripartono da zero. Per sapere quanto credito resta davvero apri il sito di Exa o di Cerebras.",
  serviceName: (service: UsageService): string => serviceNames[service],
  callsLabel: "Chiamate",
  failedLabel: "Andate a vuoto",
  declaredLabel: "Costo dichiarato dal fornitore",
  declaredHint: "Il fornitore lo scrive nella sua risposta.",
  estimatedLabel: "Costo stimato da noi",
  estimatedHint: "Lo calcoliamo con la tariffa che abbiamo impostato.",
  averageLabel: "Costo medio per chiamata",
  lastCallLabel: "Ultima chiamata",
  noCallsYet: "Nessuna chiamata questo mese",
  budgetLabel: "Budget del mese",
  remainingLabel: "Resta del budget",
  noBudget:
    "Nessun budget impostato: mostriamo solo quanto è stato speso, senza percentuali.",
  uncosted: (count: number): string =>
    count === 1
      ? "1 chiamata senza un costo noto: non è in nessun totale."
      : `${String(count)} chiamate senza un costo noto: non sono in nessun totale.`,
  money: (value: number): string => formatUsd(value),
  /** Raised above the whole panel while the provider is refusing us. */
  exhaustedTitle: (service: UsageService): string =>
    `Il credito ${serviceNamesOf[service]} è finito`,
  refusedTitle: (service: UsageService): string =>
    `Il fornitore ${serviceNamesOf[service]} ci ha rifiutato`,
  exhaustionDescription: (
    kind: UsageExhaustionKind,
    httpStatus: number,
    at: string,
  ): string =>
    kind === "exhausted"
      ? `Il fornitore ha risposto ${String(httpStatus)} il ${formatDateTime(at)}: non accetta chiamate finché non torna credito, e da allora nessuna è passata. Le cifre qui sotto non lo mostrano.`
      : `Il fornitore ha risposto ${String(httpStatus)} il ${formatDateTime(at)} e da allora nessuna chiamata è passata. Può essere il credito finito o un limite d'uso superato: non lo sappiamo, controlla sul suo sito.`,
} as const;

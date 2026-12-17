/**
 * The closed lists of a product report, in Italian.
 *
 * `ProductReportStatus` is deliberately **not** worded as a proposal is: a report
 * proposes nothing, so «approvata» would name nothing. The four words below say
 * where the report is and nothing about whether the person who sent it was right —
 * `dismissed` in particular is «non accolta», not «respinta», because a report that
 * does not hold is not a fault of whoever sent it.
 *
 * `ProductReportTransition` is the same list minus `open`, worded as **what an
 * administrator does** rather than where the report ends up: a button says an
 * action, and «Prendi in carico» is an action where «In lavorazione» is a state.
 */
import type {
  ProductChangeAction,
  ProductReportStatus,
  ProductReportTransition,
} from "@nutrevo/contracts";

export const productReportStatuses: Readonly<
  Record<ProductReportStatus, string>
> = {
  open: "Da leggere",
  in_review: "In lavorazione",
  resolved: "Risolta",
  dismissed: "Non accolta",
};

export const productReportTransitions: Readonly<
  Record<ProductReportTransition, string>
> = {
  in_review: "Prendi in carico",
  resolved: "Segna come risolta",
  dismissed: "Non accogliere",
};

/** What an administrator did to a product, in the trace. */
export const productChangeActions: Readonly<
  Record<ProductChangeAction, string>
> = {
  created: "Censito a mano",
  retired: "Ritirato dal catalogo",
  updated: "Corretto",
};

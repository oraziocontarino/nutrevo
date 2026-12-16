/** Proposing a correction to an evaluation, and the administration queue. */
export const reviewEdit = {
  dialogTitle: "Segnala un problema",
  description:
    "Dicci che cosa non torna in questa valutazione. La proposta nasce «da confermare» e un amministratore la esamina.",
  rationaleLabel: "Che cosa non torna",
  rationalePlaceholder:
    "Per esempio: l'etichetta dichiara farina di pollo, non pollo fresco.",
  changeTypeLabel: "Che cosa vuoi correggere",
  changeRationale: "La motivazione del voto",
  changeCriterion: "Il punteggio di un criterio",
  newRationaleLabel: "La motivazione come dovrebbe essere",
  criterionLabel: "Criterio",
  criterionPlaceholder: "Scegli il criterio",
  scoreLabel: "Punteggio proposto, da 0 a 100",
  submit: "Invia la proposta",
  submitting: "Invio in corso",
  sentTitle: "Proposta inviata",
  sentDescription:
    "Grazie: la proposta è «da confermare» e un amministratore la esaminerà.",
} as const;

/**
 * The administration panel, read by **both** applications now: on the web it is
 * a destination of its own, on the phone it is an entry of the Profilo screen,
 * drawn only for an administrator (CLAUDE.md, «Le superfici»). The sentences
 * always lived here, which is what made that change cheap.
 */
export const admin = {
  title: "Pannello di amministrazione",
  description:
    "Due code: le proposte di modifica di una valutazione e le segnalazioni sui prodotti.",
  queuesLabel: "Code del pannello",
  reviewEditsTabLabel: "Proposte di modifica",
  queueLabel: "Proposte da confermare",
  emptyTitle: "Nessuna proposta",
  emptyDescription: "La coda è vuota.",
  loading: "Caricamento della coda",
  proposedBy: "Proposta da",
  proposedAt: "Inviata il",
  productLabel: "Prodotto",
  openProduct: "Apri la scheda del prodotto",
  rationaleTitle: "Motivo della proposta",
  changesTitle: "Che cosa cambierebbe",
  currentTitle: "Valutazione attuale",
  proposedTitle: "Come sarebbe",
  changeRationale: "Motivazione del voto",
  changeCriterion: "Punteggio di un criterio",
  changeFlag: "Segnalazione su un ingrediente",
  changeRecipe: "Composizione della ricetta",
  flagAdd: "Da aggiungere",
  flagRemove: "Da togliere",
  recipeIngredients: "ingredienti proposti",
  approve: "Approva",
  reject: "Rifiuta",
  deciding: "Decisione in corso",
  rejectDialogTitle: "Rifiuta la proposta",
  rejectDescription:
    "Il motivo è mostrato a chi ha proposto la modifica: scrivine uno che si capisca.",
  rejectReasonLabel: "Motivo del rifiuto",
  rejectConfirm: "Rifiuta la proposta",
  forbiddenTitle: "Pagina riservata",
  forbiddenDescription:
    "Il pannello di amministrazione è riservato agli amministratori.",
} as const;

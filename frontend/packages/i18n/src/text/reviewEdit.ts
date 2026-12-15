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
 * The administration panel is web only — there is no mobile twin — but the
 * sentences live here all the same: they are text, and text has one home. The
 * web app is simply the only one that reads them.
 */
export const admin = {
  title: "Pannello di amministrazione",
  description:
    "Le proposte di modifica «da confermare». Confronta la valutazione attuale con quella proposta, poi decidi.",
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

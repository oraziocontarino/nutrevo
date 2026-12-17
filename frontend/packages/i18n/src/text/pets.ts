/**
 * The animals of the family, in the words of the person who keeps them.
 *
 * `emptyTitle` and `emptyDescription` are the first thing anyone sees on this screen:
 * nobody has an animal registered the first time, so the page invites instead of
 * showing nothing. The confirmation names the animal and says what will happen to it:
 * «sei sicuro?» is not an answer to «che cosa succede?».
 */
export const pets = {
  title: "I miei animali",
  description:
    "I tuoi animali, con la loro età, il loro peso e ciò che mangiano con più cura.",
  listLabel: "I tuoi animali",
  loading: "Caricamento dei tuoi animali",
  add: "Aggiungi un animale",
  emptyTitle: "Non hai ancora aggiunto nessun animale",
  emptyDescription:
    "Aggiungi il tuo cane o il tuo gatto: bastano il nome, la specie, il peso e più o meno quando è nato.",
  edit: "Modifica",
  remove: "Togli",
  editAccessibleLabel: (name: string) => `Modifica ${name}`,
  removeAccessibleLabel: (name: string) => `Togli ${name}`,
  weight: (formattedKg: string) => `${formattedKg} kg`,
  noTargets: "Nessuna esigenza particolare",
  addTitle: "Nuovo animale",
  editTitle: (name: string) => `Modifica ${name}`,
  nameLabel: "Nome",
  speciesLabel: "Specie",
  speciesPlaceholder: "Scegli la specie",
  weightLabel: "Peso (kg)",
  weightDescription: "Anche approssimativo: lo puoi cambiare quando vuoi.",
  targetsLabel: "Esigenze particolari",
  targetsDescription:
    "Spunta quelle che valgono per il tuo animale. Se non ne ha, non spuntare niente.",
  iconLabel: "Il disegno del tuo animale",
  birth: {
    /** The title of the whole field. What is asked is named before anything is asked of it. */
    legend: "Data di nascita",
    description:
      "Se non sai il giorno preciso va bene lo stesso: dicci quello che sai.",
    /** The menu says *what is known*; the field after it takes that shape. */
    knownLabel: "Che cosa sai?",
    knownPlaceholder: "Scegli",
    modeRequired: "Scegli che cosa sai della data di nascita.",
    day: "La data esatta",
    month: "Il mese e l'anno",
    year: "Solo l'anno",
    approximate: "Più o meno quanti anni ha",
    /** The second field before a choice is made: it is there, and it says why it waits. */
    lockedLabel: "La data",
    lockedDescription: "Scegli prima che cosa sai, qui sopra.",
    dayLabel: "Giorno, mese e anno",
    monthLabel: "Mese e anno",
    yearLabel: "Anno",
    yearPlaceholder: "2019",
    approximateYearsLabel: "Anni",
    approximateMonthsLabel: "Mesi in più (se li sai)",
  },
  save: "Salva",
  saving: "Salvataggio in corso",
  cancel: "Annulla",
  confirmRemove: {
    heading: (name: string) => `Togliere ${name}?`,
    consequence: (name: string) =>
      `${name} sparirà dai tuoi animali, con il suo peso e le sue esigenze. Non si può rimettere: per riaverlo dovrai aggiungerlo di nuovo.`,
    confirm: "Sì, toglilo",
    cancel: "No, tienilo",
  },
} as const;

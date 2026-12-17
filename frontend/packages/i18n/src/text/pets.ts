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
    "Aggiungi il tuo cane o il tuo gatto: bastano il nome, la specie e un'idea di quanto è grande.",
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
  targetsLabel: "Disturbi alimentari o malattie",
  targetsDescription:
    "Scegli ciò che riguarda il tuo animale. Se non c'è niente, lascia vuoto.",
  iconLabel: "Scegli un disegno",
  birth: {
    legend: "Quando è nato",
    description:
      "Puoi scrivere la data esatta, solo l'anno, oppure più o meno quanti anni ha.",
    precisionLabel: "Come preferisci dirlo?",
    day: "La data esatta",
    month: "Il mese e l'anno",
    year: "Solo l'anno",
    approximate: "Più o meno quanti anni ha",
    dayLabel: "Data di nascita",
    monthLabel: "Mese di nascita",
    yearLabel: "Anno di nascita",
    approximateYearsLabel: "Anni",
    approximateMonthsLabel: "Mesi in più",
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

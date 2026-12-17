/**
 * The words of the pets of the family: the drawings they can be given and the coats.
 *
 * Keys are the ones of the contract. The colour names are said in the interface only
 * where colour carries a meaning (a label next to a swatch): the name is for who cannot
 * see the colour, so it describes the coat, not the token.
 */
import type { PetCoatColor, PetIconKey } from "@nutrevo/contracts";

export const petIcons: Readonly<Record<PetIconKey, string>> = {
  dog_1: "Cane",
  cat_1: "Gatto",
  paw_1: "Zampa",
};

export const petCoatColors: Readonly<Record<PetCoatColor, string>> = {
  black: "Nero",
  white: "Bianco",
  grey: "Grigio",
  brown: "Marrone",
  ginger: "Rosso",
  cream: "Crema",
};

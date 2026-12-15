/** Every route of the web app, written once so no screen builds a URL by hand. */
export const paths = {
  home: "/",
  search: "/cerca",
  lookup: "/cerca/assistita",
  scan: "/scansiona",
  rankings: "/classifiche",
  // A ranking is the pair (species, category), so both travel in the path: a
  // ranking has to be shareable with a link, and a link that carries only half the
  // pair opens a different list from the one that was sent.
  ranking: (species: string, categoryKey: string): string =>
    `/classifiche/${species}/${categoryKey}`,
  rankingPattern: "/classifiche/:species/:categoryKey",
  history: "/cronologia",
  alternatives: "/alternative",
  productAlternatives: (productId: string): string =>
    `/alternative/${productId}`,
  productAlternativesPattern: "/alternative/:productId",
  product: (productId: string): string => `/prodotti/${productId}`,
  productPattern: "/prodotti/:productId",
  method: "/metodo",
  favorites: "/preferiti",
  preferences: "/preferenze",
  login: "/accesso",
  admin: "/amministrazione",
} as const;

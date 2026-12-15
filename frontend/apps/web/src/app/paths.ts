/** Every route of the web app, written once so no screen builds a URL by hand. */
export const paths = {
  home: "/",
  search: "/cerca",
  lookup: "/cerca/assistita",
  scan: "/scansiona",
  rankings: "/classifiche",
  ranking: (categoryKey: string): string => `/classifiche/${categoryKey}`,
  rankingPattern: "/classifiche/:categoryKey",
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

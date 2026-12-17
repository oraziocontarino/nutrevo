/**
 * Every route of the web app, written once so no screen builds a URL by hand.
 *
 * The whole surface is declared here, including the paths of the sign-up and
 * password screens that do not exist yet: whoever writes those screens
 * registers them in `router.tsx` and does not have to come back into this file
 * to invent a URL, which is how two spellings of the same page are born.
 */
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

  /**
   * «I miei prodotti»: history and favourites are the same question — what have
   * I already looked at — so they share one destination and two tabs. Each tab
   * is a real route: a tab that cannot be sent in a link is not a page.
   */
  mine: "/i-miei-prodotti",
  mineHistory: "/i-miei-prodotti/cronologia",
  mineFavorites: "/i-miei-prodotti/preferiti",

  /** Profile gathers what used to be scattered: preferences, method, theme, admin. */
  profile: "/profilo",
  preferences: "/profilo/preferenze",
  changePassword: "/profilo/password",
  /** The animals of the family: private, one level under the profile. */
  pets: "/profilo/animali",

  method: "/metodo",
  admin: "/amministrazione",
  /**
   * Correcting one product: a page, not a dialog. The form carries the whole
   * recipe and the recomputed grade next to it, which is more than a dialog can
   * hold; and an administrator who has read a report wants to send the address
   * of the product they are fixing to the colleague who reported it.
   */
  /**
   * Cataloguing a product by hand. Declared before the pattern below on purpose:
   * `nuovo` is a literal and `:productId` is not, and the literal has to win.
   */
  adminProductNew: "/amministrazione/prodotti/nuovo",
  adminProduct: (productId: string): string =>
    `/amministrazione/prodotti/${productId}`,
  adminProductPattern: "/amministrazione/prodotti/:productId",

  product: (productId: string): string => `/prodotti/${productId}`,
  productPattern: "/prodotti/:productId",
  /**
   * Alternatives are alternatives *to something*: the route keeps the product
   * in the path and there is no menu entry without one, because that page is
   * empty by definition.
   */
  productAlternatives: (productId: string): string =>
    `/alternative/${productId}`,
  productAlternativesPattern: "/alternative/:productId",

  login: "/accesso",
  register: "/registrazione",
  forgotPassword: "/accesso/password-dimenticata",
  // The token travels in the query string, not in the path: a path segment ends
  // up in server logs and in the Referer header of every asset on the page.
  resetPassword: "/accesso/reimposta",
  oauthCallback: (provider: string): string => `/accesso/oauth/${provider}`,
  oauthCallbackPattern: "/accesso/oauth/:provider",

  /**
   * The old addresses, kept as redirects. They were live, they are in somebody's
   * bookmarks, and a link that used to work and now shows the search page is a
   * small betrayal.
   */
  legacyHistory: "/cronologia",
  legacyFavorites: "/preferiti",
  legacyPreferences: "/preferenze",
} as const;

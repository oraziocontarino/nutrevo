/**
 * The names of the Mongo collections, all of them, in one place.
 *
 * Mongo is the shared instance of the machine (the `casita-mongodb` container), and the
 * convention there is one database per project: ours is `db_nutrevo`, and nothing we
 * write ever leaves it. Inside it every collection carries the `nv_` prefix — redundant
 * now, useful in a backup that mixes projects — and nothing may land outside this list.
 * A string `"nv_…"` written anywhere else in the backend is a defect: a typo in a query
 * is silent, a typo on this constant does not compile.
 */

/** Every collection of Nutrevo, by the name the code calls it. */
export const COLLECTIONS = {
  products: "nv_products",
  evaluations: "nv_evaluations",
  lookups: "nv_lookups",
  lookupMisses: "nv_lookup_misses",
  reviewEdits: "nv_review_edits",
  productReports: "nv_product_reports",
  productChanges: "nv_product_changes",
  users: "nv_users",
  sessions: "nv_sessions",
  identities: "nv_identities",
  passwordResets: "nv_password_resets",
  oauthStates: "nv_oauth_states",
  rateLimits: "nv_rate_limits",
  aiCalls: "nv_ai_calls",
  searchCalls: "nv_search_calls",
  additives: "nv_additives",
  favorites: "nv_favorites",
  history: "nv_history",
  preferences: "nv_preferences",
  pets: "nv_pets",
} as const satisfies Readonly<Record<string, `nv_${string}`>>;

/** The key a collection is known by inside the backend. */
export type CollectionKey = keyof typeof COLLECTIONS;

/** The name of a collection as Mongo sees it. */
export type CollectionName = (typeof COLLECTIONS)[CollectionKey];

/** The names, for whoever has to walk all of them. */
export const COLLECTION_NAMES: readonly CollectionName[] =
  Object.values(COLLECTIONS);

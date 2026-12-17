/**
 * Every index of Nutrevo, declared once, as data.
 *
 * Kept apart from the code that creates them so there is a single list to read, to
 * review and to test. `createIndex` is idempotent as long as a name is never reused
 * for a different key or a different option, which is why every index here carries an
 * explicit `name`.
 */
import type { CreateIndexesOptions, Db, IndexSpecification } from "mongodb";
import {
  COLLECTIONS,
  type CollectionName,
} from "../repositories/collections.js";

/** One index, with the reason it exists. */
export interface IndexDeclaration {
  readonly collection: CollectionName;
  readonly name: string;
  readonly key: IndexSpecification;
  readonly options?: CreateIndexesOptions;
  /** Why it is there. Read by whoever wonders whether it can go. */
  readonly why: string;
}

/** How long a lookup lives before Mongo drops it, in seconds. */
export const LOOKUP_TTL_SECONDS = 0;

/** The indexes, grouped by collection, in the order they are created. */
export const INDEX_DECLARATIONS: readonly IndexDeclaration[] = [
  {
    collection: COLLECTIONS.products,
    name: "nv_products_barcode_unique",
    key: { barcode: 1 },
    // Sparse: most products of the catalogue have no barcode yet, and a unique index
    // without `sparse` would let exactly one of them exist.
    options: { unique: true, sparse: true },
    why: "A barcode identifies one product: the scan must not land on two.",
  },
  {
    collection: COLLECTIONS.products,
    name: "nv_products_text",
    key: { brand: "text", name: "text" },
    options: { weights: { brand: 2, name: 3 }, default_language: "italian" },
    why: "`listProducts` searches free text over brand and name.",
  },
  {
    collection: COLLECTIONS.products,
    name: "nv_products_species",
    key: { species: 1 },
    why: "Every list and every ranking filters by the animal first.",
  },
  {
    collection: COLLECTIONS.products,
    name: "nv_products_category",
    key: { category: 1 },
    why: "Rankings and alternatives are drawn inside one category.",
  },
  {
    collection: COLLECTIONS.products,
    name: "nv_products_species_category_form_life_stage",
    key: { species: 1, category: 1, form: 1, lifeStage: 1 },
    // One compound index rather than four single ones: `listProducts` combines these
    // filters, and Mongo uses one index per query. The order is the order the
    // catalogue narrows in — the animal first, then the kind of food — so a query on
    // `species` alone, or on `species` plus `category`, uses the same index through
    // its prefix.
    why: "`listProducts` filters by species, category, form and life stage together.",
  },
  {
    collection: COLLECTIONS.products,
    name: "nv_products_targets",
    key: { targets: 1 },
    // Multikey: `targets` is an array, and `$all` reads this one.
    why: "`listProducts` filters on the claims of the label, combined with AND.",
  },
  {
    collection: COLLECTIONS.evaluations,
    name: "nv_evaluations_product_version",
    key: { productId: 1, version: -1 },
    why: "The evaluation in force is the newest version of a product.",
  },
  {
    collection: COLLECTIONS.lookups,
    name: "nv_lookups_expires_ttl",
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: LOOKUP_TTL_SECONDS },
    why: "A lookup is a short lived thing: Mongo drops it at `expiresAt`.",
  },
  {
    collection: COLLECTIONS.lookups,
    name: "nv_lookups_user",
    key: { userId: 1, createdAt: -1 },
    why: "A lookup is read back by the user who started it, and by nobody else.",
  },
  {
    collection: COLLECTIONS.lookupMisses,
    name: "nv_lookup_misses_barcode_unique",
    key: { barcode: 1 },
    options: { unique: true },
    why: "One row per barcode: `remember` upserts on it and `isRemembered` reads it.",
  },
  {
    collection: COLLECTIONS.lookupMisses,
    name: "nv_lookup_misses_expires_ttl",
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: 0 },
    // A hole that never expired would make a product added to the open databases next
    // month permanently invisible to us, which is the worst failure of this chain
    // because it is silent.
    why: "A barcode absent today may exist next month: the memory of a hole expires.",
  },
  {
    collection: COLLECTIONS.reviewEdits,
    name: "nv_review_edits_status_created",
    key: { status: 1, createdAt: -1 },
    why: "The administrator's queue is the pending ones, newest first.",
  },
  {
    collection: COLLECTIONS.productReports,
    name: "nv_product_reports_status_created",
    key: { status: 1, createdAt: -1 },
    why: "The administrator's queue of reports is the open ones, newest first.",
  },
  {
    collection: COLLECTIONS.productReports,
    name: "nv_product_reports_product_status",
    key: { productId: 1, status: 1 },
    // Two readers at once: the count of open reports the panel shows next to a
    // product, and the per (person, product) limit that keeps one person from
    // filling the queue.
    why: "`openReportCount` and the limit on open reports both narrow on it.",
  },
  {
    collection: COLLECTIONS.productReports,
    name: "nv_product_reports_reporter_product_status",
    key: { reportedBy: 1, productId: 1, status: 1 },
    why: "The limit is per target — the (person, product) pair — and reads this one.",
  },
  {
    collection: COLLECTIONS.productChanges,
    name: "nv_product_changes_product_created",
    key: { productId: 1, createdAt: -1 },
    why: "What was done to a product, newest first. Nothing else reads this collection.",
  },
  {
    collection: COLLECTIONS.users,
    name: "nv_users_email_unique",
    key: { email: 1 },
    options: { unique: true },
    why: "An address is one account: it is what `login` matches on.",
  },
  {
    collection: COLLECTIONS.sessions,
    name: "nv_sessions_expires_ttl",
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: 0 },
    why: "A session that is over stops taking room on its own.",
  },
  {
    collection: COLLECTIONS.sessions,
    name: "nv_sessions_refresh_token_hash",
    key: { refreshTokenHash: 1 },
    options: { unique: true },
    why: "`refreshSession` finds the session by the fingerprint of its refresh token.",
  },
  {
    collection: COLLECTIONS.sessions,
    name: "nv_sessions_access_token_hash",
    key: { accessTokenHash: 1 },
    options: { unique: true },
    why: "Every authenticated request resolves its token through this one.",
  },
  {
    collection: COLLECTIONS.identities,
    name: "nv_identities_provider_user_unique",
    key: { provider: 1, providerUserId: 1 },
    options: { unique: true },
    why: "One account of a provider belongs to one user of ours, and to no other.",
  },
  {
    collection: COLLECTIONS.identities,
    name: "nv_identities_user",
    key: { userId: 1 },
    why: "«Which providers is this account linked to», for the account page.",
  },
  {
    collection: COLLECTIONS.passwordResets,
    name: "nv_password_resets_expires_ttl",
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: 0 },
    why: "A reset link that was never used stops taking room on its own.",
  },
  {
    collection: COLLECTIONS.passwordResets,
    name: "nv_password_resets_selector_unique",
    key: { selector: 1 },
    options: { unique: true },
    why: "`resetPassword` finds the row by the public half of its token.",
  },
  {
    collection: COLLECTIONS.passwordResets,
    name: "nv_password_resets_user",
    key: { userId: 1 },
    why: "A successful reset spends every other outstanding link of that user.",
  },
  {
    collection: COLLECTIONS.oauthStates,
    name: "nv_oauth_states_expires_ttl",
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: 0 },
    why: "An authorization nobody completed is gone ten minutes later.",
  },
  {
    collection: COLLECTIONS.oauthStates,
    name: "nv_oauth_states_state_unique",
    key: { state: 1 },
    options: { unique: true },
    why: "The callback finds its state by this one, and spends it once.",
  },
  {
    collection: COLLECTIONS.rateLimits,
    name: "nv_rate_limits_key_unique",
    key: { key: 1 },
    options: { unique: true },
    why: "One counter per target, and the upsert of `hit` relies on it being one.",
  },
  {
    collection: COLLECTIONS.rateLimits,
    name: "nv_rate_limits_expires_ttl",
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: 0 },
    why: "A window that has closed stops taking room on its own.",
  },
  {
    collection: COLLECTIONS.additives,
    name: "nv_additives_code_unique",
    key: { code: 1 },
    options: { unique: true },
    why: "`code` is the identity of an additive, and the key of its card.",
  },
  {
    collection: COLLECTIONS.favorites,
    name: "nv_favorites_user_product_unique",
    key: { userId: 1, productId: 1 },
    options: { unique: true },
    why: "It is this index that produces `favorite_already_exists`.",
  },
  {
    collection: COLLECTIONS.history,
    name: "nv_history_user_viewed",
    key: { userId: 1, viewedAt: -1 },
    why: "The history is read newest first, for one user at a time.",
  },
  {
    collection: COLLECTIONS.pets,
    name: "nv_pets_user_created",
    key: { userId: 1, createdAt: 1 },
    why: "The family is read for one user at a time, the oldest member first.",
  },
  {
    collection: COLLECTIONS.aiCalls,
    name: "nv_ai_calls_provider_created",
    key: { provider: 1, createdAt: -1 },
    why: "The usage panel adds up one provider over one month, and asks for its newest refusal.",
  },
  {
    collection: COLLECTIONS.searchCalls,
    name: "nv_search_calls_provider_created",
    key: { provider: 1, createdAt: -1 },
    why: "The usage panel adds up one provider over one month, and asks for its newest refusal.",
  },
  {
    collection: COLLECTIONS.preferences,
    name: "nv_preferences_user_unique",
    key: { userId: 1 },
    options: { unique: true },
    why: "A user has one set of dietary preferences, not a list of them.",
  },
];

/**
 * Creates every index, and says how many it created.
 *
 * Idempotent on purpose: it runs at every boot, and running it twice must change
 * nothing. `createIndex` on an index that already exists with the same key and the
 * same options is a no-op in Mongo.
 */
export async function ensureIndexes(db: Db): Promise<number> {
  for (const declaration of INDEX_DECLARATIONS) {
    const collection = db.collection(declaration.collection);
    await collection.createIndex(declaration.key, {
      name: declaration.name,
      ...declaration.options,
    });
  }

  return INDEX_DECLARATIONS.length;
}

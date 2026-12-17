/**
 * The repositories, built on one connection.
 *
 * Only re-exports and the one factory that wires them: no logic lives here.
 */
import type { Db } from "mongodb";
import {
  createAdditiveRepository,
  type AdditiveRepository,
} from "./additiveRepository.js";
import {
  createAiCallRepository,
  type AiCallRepository,
} from "./aiCallRepository.js";
import {
  createSearchCallRepository,
  type SearchCallRepository,
} from "./searchCallRepository.js";
import {
  createEvaluationRepository,
  type EvaluationRepository,
} from "./evaluationRepository.js";
import {
  createFavoriteRepository,
  type FavoriteRepository,
} from "./favoriteRepository.js";
import {
  createHistoryRepository,
  type HistoryRepository,
} from "./historyRepository.js";
import {
  createIdentityRepository,
  type IdentityRepository,
} from "./identityRepository.js";
import {
  createLookupRepository,
  type LookupRepository,
} from "./lookupRepository.js";
import {
  createLookupMissRepository,
  type LookupMissRepository,
} from "./lookupMissRepository.js";
import {
  createOAuthStateRepository,
  type OAuthStateRepository,
} from "./oauthStateRepository.js";
import {
  createPasswordResetRepository,
  type PasswordResetRepository,
} from "./passwordResetRepository.js";
import { createPetRepository, type PetRepository } from "./petRepository.js";
import {
  createPreferencesRepository,
  type PreferencesRepository,
} from "./preferencesRepository.js";
import {
  createProductChangeRepository,
  type ProductChangeRepository,
} from "./productChangeRepository.js";
import {
  createProductReportRepository,
  type ProductReportRepository,
} from "./productReportRepository.js";
import {
  createProductRepository,
  type ProductRepository,
} from "./productRepository.js";
import {
  createRateLimitRepository,
  type RateLimitRepository,
} from "./rateLimitRepository.js";
import {
  createReviewEditRepository,
  type ReviewEditRepository,
} from "./reviewEditRepository.js";
import {
  createSessionRepository,
  type SessionRepository,
} from "./sessionRepository.js";
import { createUserRepository, type UserRepository } from "./userRepository.js";

export type { AdditiveRepository } from "./additiveRepository.js";
export type {
  CallLedger,
  CallOutcome,
  CallSummary,
  Refusal,
  UsageWindow,
} from "./callLedger.js";
export type {
  NewSearchCall,
  SearchCall,
  SearchCallRepository,
} from "./searchCallRepository.js";
export type {
  AiCall,
  AiCallRepository,
  AiOperation,
  AiOutcome,
  NewAiCall,
} from "./aiCallRepository.js";
export type {
  EvaluationPage,
  EvaluationRepository,
  NewEvaluation,
  RankedQuery,
} from "./evaluationRepository.js";
export type {
  FavoriteLink,
  FavoriteLinkPage,
  FavoriteRepository,
} from "./favoriteRepository.js";
export type {
  HistoryLink,
  HistoryLinkPage,
  HistoryRepository,
} from "./historyRepository.js";
export type {
  Identity,
  IdentityRepository,
  NewIdentity,
} from "./identityRepository.js";
export type {
  NewOAuthState,
  OAuthStateClaim,
  OAuthStateRepository,
} from "./oauthStateRepository.js";
export type {
  NewPasswordReset,
  PasswordReset,
  PasswordResetLookup,
  PasswordResetRepository,
} from "./passwordResetRepository.js";
export type { LookupMissRepository } from "./lookupMissRepository.js";
export {
  LOOKUP_MISS_TTL_DAYS,
  LOOKUP_MISS_TTL_SECONDS,
} from "./lookupMissRepository.js";
export type {
  LookupOutcome,
  LookupRepository,
  NewLookup,
  OwnedLookup,
} from "./lookupRepository.js";
export type { NewPet, PetRepository } from "./petRepository.js";
export type { PreferencesRepository } from "./preferencesRepository.js";
export { EMPTY_PREFERENCES } from "./preferencesRepository.js";
export type {
  CategoryCount,
  NewProduct,
  ProductPage,
  ProductRepository,
  Retirement,
} from "./productRepository.js";
export type {
  NewProductChange,
  ProductChangeRepository,
} from "./productChangeRepository.js";
export type {
  NewProductReport,
  ProductReportDecision,
  ProductReportPage,
  ProductReportRepository,
} from "./productReportRepository.js";
export type {
  RateLimitRepository,
  RateLimitState,
} from "./rateLimitRepository.js";
export type {
  DecidedReviewEditPage,
  NewReviewEdit,
  ReviewEditDecision,
  ReviewEditPage,
  ReviewEditRepository,
} from "./reviewEditRepository.js";
export type {
  NewSession,
  Session,
  SessionRepository,
} from "./sessionRepository.js";
export type {
  NewUser,
  SavedUser,
  StoredUser,
  UserRepository,
} from "./userRepository.js";

/** Every repository the service has, in one object. */
export interface Repositories {
  readonly products: ProductRepository;
  readonly evaluations: EvaluationRepository;
  readonly users: UserRepository;
  readonly sessions: SessionRepository;
  readonly identities: IdentityRepository;
  readonly passwordResets: PasswordResetRepository;
  readonly oauthStates: OAuthStateRepository;
  readonly rateLimits: RateLimitRepository;
  readonly additives: AdditiveRepository;
  readonly lookups: LookupRepository;
  /** The barcodes nobody could find, so the chain does not pay for the same «no» twice. */
  readonly lookupMisses: LookupMissRepository;
  readonly reviewEdits: ReviewEditRepository;
  /** «Questo prodotto è sbagliato»: seen only by the administration panel. */
  readonly productReports: ProductReportRepository;
  /** What an administrator did to a product, and why. Append only. */
  readonly productChanges: ProductChangeRepository;
  readonly favorites: FavoriteRepository;
  readonly history: HistoryRepository;
  readonly preferences: PreferencesRepository;
  /** The animals of each user's family. Always asked with the owner. */
  readonly pets: PetRepository;
  readonly aiCalls: AiCallRepository;
  /** The twin of `aiCalls` for the web search. */
  readonly searchCalls: SearchCallRepository;
}

/** Builds them all on one database. */
export function createRepositories(db: Db): Repositories {
  return {
    products: createProductRepository(db),
    evaluations: createEvaluationRepository(db),
    users: createUserRepository(db),
    sessions: createSessionRepository(db),
    identities: createIdentityRepository(db),
    passwordResets: createPasswordResetRepository(db),
    oauthStates: createOAuthStateRepository(db),
    rateLimits: createRateLimitRepository(db),
    additives: createAdditiveRepository(db),
    lookups: createLookupRepository(db),
    lookupMisses: createLookupMissRepository(db),
    reviewEdits: createReviewEditRepository(db),
    productReports: createProductReportRepository(db),
    productChanges: createProductChangeRepository(db),
    favorites: createFavoriteRepository(db),
    history: createHistoryRepository(db),
    preferences: createPreferencesRepository(db),
    pets: createPetRepository(db),
    aiCalls: createAiCallRepository(db),
    searchCalls: createSearchCallRepository(db),
  };
}

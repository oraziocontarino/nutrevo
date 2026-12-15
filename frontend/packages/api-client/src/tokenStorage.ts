/**
 * Where the tokens of a session survive a reload, and the one thing web and mobile
 * genuinely do differently.
 *
 * The web hands in a `localStorage` backed implementation, mobile an `AsyncStorage` or
 * `expo-secure-store` one. Nothing else in this package knows which: the store is built
 * by `createNutrevoStore`, which takes the storage as an option.
 *
 * The three methods are asynchronous on both platforms. On mobile they have to be, and a
 * signature that changes with the platform would push the difference back into the apps,
 * which is exactly what this interface exists to prevent.
 */
import { LoginResponseSchema } from "@nutrevo/contracts";
import type { SessionUser } from "@nutrevo/contracts";

/** What is kept between two runs of the app: the tokens and who they belong to. */
export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  /** When the access token stops being accepted, ISO 8601. */
  expiresAt: string;
  user: SessionUser;
}

/**
 * The shape of a stored session, reused from the contract: a `LoginResponse` is exactly
 * what is kept. Reading storage goes through this schema, so a value written by an older
 * version of the app is dropped instead of being trusted.
 */
export const StoredSessionSchema = LoginResponseSchema;

export interface TokenStorage {
  /** The stored session, or `null` when there is none. Never throws. */
  get(): Promise<StoredSession | null>;
  /** Replaces the stored session. */
  set(session: StoredSession): Promise<void>;
  /** Forgets the stored session. */
  clear(): Promise<void>;
}

/**
 * A storage that keeps nothing, for tests and for a host that offers none. A session
 * opened against it lasts until the process does.
 */
export function createMemoryTokenStorage(): TokenStorage {
  let session: StoredSession | null = null;
  return {
    get: () => Promise.resolve(session),
    set: (next) => {
      session = next;
      return Promise.resolve();
    },
    clear: () => {
      session = null;
      return Promise.resolve();
    },
  };
}

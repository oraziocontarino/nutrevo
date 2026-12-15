/**
 * Signing in, renewing a session and resolving a bearer token.
 *
 * The routes stay thin: they declare their schemas and call in here. Everything about
 * how a token is made, stored and checked lives in `tokens.ts` and in this file.
 */
import type { LoginResponse, SessionUser } from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import type { Repositories, Session } from "../repositories/index.js";
import { decoyPasswordHash, verifyPassword } from "./passwords.js";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  expiryFrom,
  fingerprintOf,
  newToken,
} from "./tokens.js";

/** A fresh pair of tokens and the instants they die at. */
interface TokenPair {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly accessTokenHash: string;
  readonly refreshTokenHash: string;
  readonly accessTokenExpiresAt: Date;
  readonly expiresAt: Date;
}

/** Mints a pair. Neither token is ever written anywhere but to the caller. */
function mintTokens(now: Date): TokenPair {
  const accessToken = newToken();
  const refreshToken = newToken();

  return {
    accessToken,
    refreshToken,
    accessTokenHash: fingerprintOf(accessToken),
    refreshTokenHash: fingerprintOf(refreshToken),
    accessTokenExpiresAt: expiryFrom(now, ACCESS_TOKEN_TTL_SECONDS),
    expiresAt: expiryFrom(now, REFRESH_TOKEN_TTL_SECONDS),
  };
}

/** The answer of `login` and of `refreshSession`, which are the same shape. */
function loginResponse(user: SessionUser, tokens: TokenPair): LoginResponse {
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    expiresAt: tokens.accessTokenExpiresAt.toISOString(),
    user,
  };
}

/** What the service does with sessions. */
export interface AuthService {
  login(email: string, password: string, now?: Date): Promise<LoginResponse>;
  refresh(refreshToken: string, now?: Date): Promise<LoginResponse>;
  /** The user behind an access token, or an `unauthorized` error. */
  resolveAccessToken(token: string, now?: Date): Promise<SessionUser>;
}

/** Builds the service on the repositories. */
export function createAuthService(repositories: Repositories): AuthService {
  async function openSession(
    user: SessionUser,
    now: Date,
  ): Promise<LoginResponse> {
    const tokens = mintTokens(now);
    await repositories.sessions.insert(
      {
        userId: user.id,
        accessTokenHash: tokens.accessTokenHash,
        refreshTokenHash: tokens.refreshTokenHash,
        accessTokenExpiresAt: tokens.accessTokenExpiresAt,
        expiresAt: tokens.expiresAt,
      },
      now,
    );

    return loginResponse(user, tokens);
  }

  async function userOfSession(session: Session): Promise<SessionUser> {
    const user = await repositories.users.byId(session.userId);
    if (user === null) {
      // The account is gone but a session survived it: end the session rather than
      // serve a request on behalf of nobody.
      await repositories.sessions.deleteById(session.id);
      throw new AppError("unauthorized");
    }

    return user;
  }

  return {
    async login(email, password, now = new Date()) {
      const stored = await repositories.users.byEmailWithHash(email);

      // An unknown address still pays for a hash comparison, so «no such user» and
      // «wrong password» cannot be told apart by how long the answer takes.
      const matches = await verifyPassword(
        password,
        stored === null ? await decoyPasswordHash() : stored.passwordHash,
      );

      if (stored === null || !matches) {
        throw new AppError("invalid_credentials");
      }

      return openSession(stored.user, now);
    },

    async refresh(refreshToken, now = new Date()) {
      const session = await repositories.sessions.byRefreshTokenHash(
        fingerprintOf(refreshToken),
        now,
      );

      if (session === null) {
        throw new AppError("session_expired");
      }

      const user = await userOfSession(session);
      const tokens = mintTokens(now);

      // One row, new fingerprints: the old refresh token stops working the moment
      // this returns, so a stolen one is good for one use at most.
      const rotated = await repositories.sessions.rotate(session.id, {
        accessTokenHash: tokens.accessTokenHash,
        refreshTokenHash: tokens.refreshTokenHash,
        accessTokenExpiresAt: tokens.accessTokenExpiresAt,
        expiresAt: tokens.expiresAt,
      });

      if (rotated === null) {
        throw new AppError("session_expired");
      }

      return loginResponse(user, tokens);
    },

    async resolveAccessToken(token, now = new Date()) {
      const session = await repositories.sessions.byAccessTokenHash(
        fingerprintOf(token),
        now,
      );

      if (session === null) {
        throw new AppError("unauthorized");
      }

      return userOfSession(session);
    },
  };
}

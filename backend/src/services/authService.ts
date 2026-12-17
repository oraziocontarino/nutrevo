/**
 * Everything a session can be born from, and everything that ends one.
 *
 * The routes stay thin: they declare their schemas and call in here. How a token is
 * made, stored and checked lives in `tokens.ts`; how a password is hashed lives in
 * `passwords.ts`; which identity providers exist lives in `oauth/`. What lives here
 * are the decisions, and they are written down because they are decisions:
 *
 *  - **a password that changes revokes the other sessions.** Whoever changes one is
 *    usually doing it because they fear somebody else is inside;
 *  - **a reset is spent once**, and the token is never stored in a form that could
 *    be spent by whoever reads the database;
 *  - **`requestPasswordReset` answers the same thing, at the same cost, whether the
 *    address exists or not.** Anything else turns it into a register of who has an
 *    account here;
 *  - **an OAuth identity whose address is already ours is linked to that account**,
 *    but only when the provider says the address is verified. That trust is a
 *    choice, and it is bounded.
 */
import type {
  AuthProviders,
  LoginResponse,
  OAuthCallbackRequest,
  OAuthProvider,
  OAuthStart,
  PasswordResetRequested,
  RegisterRequest,
  ResetPasswordRequest,
  SessionUser,
} from "@nutrevo/contracts";
import { validationIssue } from "@nutrevo/contracts";
import { OAUTH_STATE_TTL_MINUTES } from "../config.js";
import { AppError, ValidationError } from "../plugins/errorHandler.js";
import type { Repositories, Session } from "../repositories/index.js";
import type { OAuthProviders } from "./oauth/index.js";
import { isOnOrigin } from "./publicOrigin.js";
import {
  noopPasswordResetDelivery,
  type PasswordResetDelivery,
} from "./passwordResetDelivery.js";
import {
  decoyPasswordHash,
  hashPassword,
  verifyPassword,
} from "./passwords.js";
import {
  LOGIN_RATE_LIMIT,
  PASSWORD_RESET_REQUEST_RATE_LIMIT,
  PASSWORD_RESET_SPEND_RATE_LIMIT,
  createRateLimiter,
  type RateLimiter,
} from "./rateLimiter.js";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  REFRESH_TOKEN_TTL_SECONDS,
  expiryFrom,
  fingerprintOf,
  newToken,
} from "./tokens.js";

/** How long a reset link is good for, in seconds. */
export const PASSWORD_RESET_TTL_SECONDS = 60 * 60;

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

/**
 * A reset token, in its two halves.
 *
 * `selector.secret`: the first half finds the row, the second is the one that is
 * hashed and compared. See `repositories/passwordResetRepository.ts` for why one
 * hash alone would not do.
 */
interface ResetToken {
  readonly selector: string;
  readonly secret: string;
  readonly token: string;
}

/** Mints one. */
function mintResetToken(): ResetToken {
  const selector = newToken();
  const secret = newToken();
  return { selector, secret, token: `${selector}.${secret}` };
}

/** The two halves of a token a client sent back, or `null` when it is malformed. */
function splitResetToken(
  token: string,
): { selector: string; secret: string } | null {
  const separator = token.indexOf(".");
  if (separator <= 0 || separator === token.length - 1) {
    return null;
  }

  return {
    selector: token.slice(0, separator),
    secret: token.slice(separator + 1),
  };
}

/** The user behind an access token, and the session that token belongs to. */
export interface ResolvedSession {
  readonly user: SessionUser;
  /** Needed by `changePassword`, which spares the session it is called from. */
  readonly sessionId: string;
}

/** What `changePassword` is asked. */
export interface ChangePasswordCommand {
  readonly userId: string;
  /** The session the request came in on: the only one that survives. */
  readonly sessionId: string;
  readonly currentPassword: string | undefined;
  readonly newPassword: string;
}

/** What `startOAuth` is asked. */
export interface OAuthStartCommand {
  /** Where the provider is to send the user back, as the client asked. */
  readonly redirectUri: string;
  /**
   * The origin **this request** arrived on, scheme and port included.
   *
   * It is what every absolute URL of the answer is built on, and what the redirect
   * is measured against. The route reads it from the request; it is never the
   * address the process listens on, which behind the gateway is `0.0.0.0:3002` and
   * leads nowhere. `NUTREVO_PUBLIC_URL`, when set, takes precedence over it.
   */
  readonly requestOrigin: string;
}

/** What the service is built on, beyond the repositories. */
export interface AuthServiceOptions {
  /** The providers this deployment offers. Empty is a normal state. */
  readonly oauth?: OAuthProviders;
  /** Where a reset link goes. Nowhere, until a mailer is wired in. */
  readonly delivery?: PasswordResetDelivery;
  /**
   * The redirects `startOAuth` accepts, named one by one.
   *
   * Empty does **not** mean «any»: it means «any address on the public origin this
   * request came in on», which is where the web app lives and the only place a
   * session has any business landing. The list is for the deployment whose web app
   * is served from somewhere else — a Vite dev server on another port, say.
   */
  readonly allowedRedirectUris?: readonly string[];
  /**
   * The public origin, when the deployment configures one (`NUTREVO_PUBLIC_URL`).
   * Absent, `startOAuth` uses the origin the request arrived on.
   */
  readonly publicUrl?: string | undefined;
  /** The attempt limits. Built on `nv_rate_limits` when nobody hands one over. */
  readonly rateLimiter?: RateLimiter;
}

/** What the service does with sessions. */
export interface AuthService {
  login(email: string, password: string, now?: Date): Promise<LoginResponse>;
  /** Opens an account and the session that comes with it. */
  register(request: RegisterRequest, now?: Date): Promise<LoginResponse>;
  refresh(refreshToken: string, now?: Date): Promise<LoginResponse>;
  /** The user and session behind an access token, or an `unauthorized` error. */
  resolveAccessToken(token: string, now?: Date): Promise<ResolvedSession>;
  /** Always answers the same thing, whether the address is known or not. */
  requestPasswordReset(
    email: string,
    now?: Date,
  ): Promise<PasswordResetRequested>;
  /** Spends a reset token, replaces the password, opens a new session. */
  resetPassword(
    request: ResetPasswordRequest,
    now?: Date,
  ): Promise<LoginResponse>;
  /** Replaces the password of the signed in user, or gives them a first one. */
  changePassword(command: ChangePasswordCommand, now?: Date): Promise<void>;
  /** The providers this server really has the keys for. */
  providers(): AuthProviders;
  startOAuth(
    provider: OAuthProvider,
    command: OAuthStartCommand,
    now?: Date,
  ): Promise<OAuthStart>;
  completeOAuth(
    provider: OAuthProvider,
    request: OAuthCallbackRequest,
    now?: Date,
  ): Promise<LoginResponse>;
}

/** Builds the service on the repositories. */
export function createAuthService(
  repositories: Repositories,
  options: AuthServiceOptions = {},
): AuthService {
  const oauthProviders: OAuthProviders = options.oauth ?? new Map();
  const delivery = options.delivery ?? noopPasswordResetDelivery();
  const allowedRedirectUris = options.allowedRedirectUris ?? [];
  const configuredPublicUrl = options.publicUrl;
  const rateLimiter =
    options.rateLimiter ?? createRateLimiter(repositories.rateLimits);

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

  /** The provider of a name, or the `404` the contract declares for it. */
  function providerOf(provider: OAuthProvider) {
    const configured = oauthProviders.get(provider);
    if (configured === undefined) {
      throw new AppError("oauth_provider_not_enabled");
    }

    return configured;
  }

  /**
   * Links a provider identity to an account, in both places at once.
   *
   * `nv_identities` is the source of truth — its unique index is what decides who
   * owns a provider identity — and the copy on the user is what every authenticated
   * answer reads `linkedProviders` from without a second query.
   */
  async function linkIdentity(
    userId: string,
    provider: OAuthProvider,
    identity: { providerUserId: string; email: string },
    now: Date,
  ): Promise<void> {
    await repositories.identities.link(
      {
        userId,
        provider,
        providerUserId: identity.providerUserId,
        email: identity.email,
      },
      now,
    );
    await repositories.users.addLinkedProvider(userId, provider);
  }

  return {
    async login(email, password, now = new Date()) {
      // Counted per address, not per caller: nginx already stops one machine from
      // flooding us, and what it cannot stop is a thousand machines trying a
      // thousand passwords on one account.
      const verdict = await rateLimiter.hit(
        "login",
        email,
        LOGIN_RATE_LIMIT,
        now,
      );

      if (!verdict.allowed) {
        throw new AppError("rate_limited", {
          retryAfterSeconds: verdict.retryAfterSeconds,
        });
      }

      const stored = await repositories.users.byEmailWithHash(email);

      // An unknown address, and an account that has no password at all, still pay
      // for a hash comparison: «no such user», «came in through Google only» and
      // «wrong password» cannot be told apart by how long the answer takes.
      const matches = await verifyPassword(
        password,
        stored?.passwordHash ?? (await decoyPasswordHash()),
      );

      if (stored === null || stored.passwordHash === null || !matches) {
        throw new AppError("invalid_credentials");
      }

      // It worked, so the counter goes: four mistyped passwords followed by the
      // right one leave nothing behind. A limit is there to stop an attack, not to
      // punish somebody for being human.
      await rateLimiter.forget("login", email);

      return openSession(stored.user, now);
    },

    async register(request, now = new Date()) {
      const existing = await repositories.users.byEmail(request.email);
      if (existing !== null) {
        throw new AppError("email_taken");
      }

      // `insert`, not an upsert: an address that arrives between the read above and
      // this write hits the unique index, which answers `email_taken` as well. An
      // upsert would quietly rewrite somebody else's account.
      const user = await repositories.users.insert(
        {
          email: request.email,
          displayName: request.displayName,
          role: "user",
          passwordHash: await hashPassword(request.password),
        },
        now,
      );

      return openSession(user, now);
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

      return { user: await userOfSession(session), sessionId: session.id };
    },

    async requestPasswordReset(email, now = new Date()) {
      // Counted on the address that was **asked for**, whether or not it exists.
      //
      // And this is the one place where the limit must not change the answer. The
      // route exists to answer `202` to everybody; if being over the limit produced
      // a `429`, that `429` would only ever be reachable for addresses somebody is
      // bothering to flood — and more to the point, an attacker could ask six times
      // for an address and read whether the sixth answer changed. Counting every
      // request, existing address or not, and never letting the verdict reach the
      // status code, closes both. What the limit does is stop the **link** from
      // being minted and delivered, which is the thing being protected: somebody
      // else's inbox.
      const verdict = await rateLimiter.hit(
        "password_reset",
        email,
        PASSWORD_RESET_REQUEST_RATE_LIMIT,
        now,
      );

      const user = await repositories.users.byEmail(email);
      const minted = mintResetToken();

      // Hashed **before** the branch, and always: `scrypt` is by far the most
      // expensive thing this route does, so paying for it whether or not the address
      // exists is what keeps the two cases the same length. Measuring the answer
      // must not tell anyone who has an account here.
      const tokenHash = await hashPassword(minted.secret);

      // The hash above is paid in every case, limited or not, known address or not:
      // it is what keeps the four combinations the same length. Skipping the write
      // below costs a millisecond against its hundred.
      if (user !== null && verdict.allowed) {
        const expiresAt = expiryFrom(now, PASSWORD_RESET_TTL_SECONDS);
        await repositories.passwordResets.insert(
          {
            selector: minted.selector,
            tokenHash,
            userId: user.id,
            expiresAt,
          },
          now,
        );

        // The plain token leaves the process here and is never written down: the
        // row holds a selector and a hash, and nothing in a log holds anything.
        await delivery.send({
          email: user.email,
          displayName: user.displayName,
          token: minted.token,
          expiresAt,
        });
      }

      // The same answer in all four cases — known or unknown, limited or not. See
      // `PasswordResetRequestedSchema`.
      return { ok: true };
    },

    async resetPassword(request, now = new Date()) {
      const halves = splitResetToken(request.token);
      if (halves === null) {
        throw new AppError("reset_token_invalid");
      }

      // Counted on the selector, which is the half of the token that is public by
      // design: the secret half never becomes a key, here or in the collection.
      //
      // It is not there to stop a guess — the secret is 256 bits — but to cap what
      // one token can cost us, since every attempt pays for a `scrypt`.
      //
      // **Over the limit answers `reset_token_invalid`, not `429`**, and that is a
      // compromise worth knowing about: `resetPassword` does not declare a `429` in
      // `contracts/openapi.json`, and inventing an undocumented status would be a
      // contract change made sideways. A token being hammered is treated as
      // unusable, which is true enough and tells the user the one thing they can
      // act on: ask for a new link.
      //
      // **It is wanted, not a leftover: do not «fix» it into a `429`.** Whoever
      // spends ten attempts on the same token within an hour is attacking it, not
      // somebody who forgot their password — one person clicks the link they were
      // sent, once. A `429` would hand that attacker two facts a `400` keeps to
      // itself: that this selector is worth rate limiting at all, and where the
      // ceiling is. The honest user never meets this branch; the one who does
      // learns nothing from it.
      const spendVerdict = await rateLimiter.hit(
        "password_reset_spend",
        halves.selector,
        PASSWORD_RESET_SPEND_RATE_LIMIT,
        now,
      );

      if (!spendVerdict.allowed) {
        throw new AppError("reset_token_invalid");
      }

      const found = await repositories.passwordResets.bySelector(
        halves.selector,
        now,
      );

      if (found.outcome === "expired") {
        throw new AppError("reset_token_expired");
      }

      if (found.outcome === "unknown") {
        // An unknown selector and a spent one answer the same thing on purpose: a
        // token that has been used must look exactly like a token that never was.
        throw new AppError("reset_token_invalid");
      }

      // Constant time, and it is `verifyPassword` doing it: the stored half is a
      // `scrypt` hash like a password, and it is compared like one.
      const matches = await verifyPassword(
        halves.secret,
        found.reset.tokenHash,
      );
      if (!matches) {
        throw new AppError("reset_token_invalid");
      }

      // Spent here, and only here. The write matches on «not used yet», so two
      // requests carrying the same token cannot both get through: the loser is told
      // the token is invalid, which by then it is.
      const spent = await repositories.passwordResets.markUsed(
        found.reset.id,
        now,
      );
      if (!spent) {
        throw new AppError("reset_token_invalid");
      }

      const user = await repositories.users.byId(found.reset.userId);
      if (user === null) {
        throw new AppError("reset_token_invalid");
      }

      await repositories.users.setPasswordHash(
        user.id,
        await hashPassword(request.password),
      );

      // Every other outstanding link of this user dies with it: one reset answered,
      // the rest are no longer a way in.
      await repositories.passwordResets.markAllUsedForUser(user.id, now);

      // It worked, so this token's counter goes with it.
      await rateLimiter.forget("password_reset_spend", halves.selector);

      // **Every** session goes, this time without an exception: whoever resets a
      // password has just proved they hold the address and nothing else, and the
      // sessions that were open belong to whoever opened them — possibly the very
      // person the reset is meant to lock out. The new session below is the only
      // one left standing.
      await repositories.sessions.deleteForUser(user.id);

      const refreshed = await repositories.users.byId(user.id);
      return openSession(refreshed ?? user, now);
    },

    async changePassword(command, now = new Date()) {
      const stored = await repositories.users.byIdWithHash(command.userId);

      if (stored === null) {
        throw new AppError("unauthorized");
      }

      if (stored.passwordHash !== null) {
        // The account has a password, so it is **required**, whatever the contract
        // allows: `currentPassword` is optional there only for whoever came in
        // through a provider and has none to prove.
        const matches =
          command.currentPassword !== undefined &&
          (await verifyPassword(command.currentPassword, stored.passwordHash));

        if (!matches) {
          throw new AppError("wrong_password");
        }
      }

      await repositories.users.setPasswordHash(
        command.userId,
        await hashPassword(command.newPassword),
      );

      // Every other session of this user ends here, and the one the request came in
      // on survives. Somebody who changes their password usually does it because
      // they think somebody else is inside: if the old sessions outlived the change,
      // the change would have accomplished nothing at all.
      await repositories.sessions.deleteForUserExcept(
        command.userId,
        command.sessionId,
      );

      // Any reset link asked for before the change is dead too: it would be a way
      // back in for whoever asked for it.
      await repositories.passwordResets.markAllUsedForUser(command.userId, now);
    },

    providers() {
      return { providers: [...oauthProviders.keys()] };
    },

    async startOAuth(provider, command, now = new Date()) {
      const configured = providerOf(provider);
      const { redirectUri } = command;

      // Where the browser believes this service lives: what the deployment declared,
      // or failing that the origin this very request came in on. **Not** the socket
      // the process listens on — see `services/publicOrigin.ts`.
      const publicOrigin = configuredPublicUrl ?? command.requestOrigin;

      // An unchecked redirect is a way of having somebody else's authorization code
      // delivered to a page of one's choosing. Without a named list the rule is the
      // narrow one that covers every ordinary deployment: the redirect must sit on
      // the public origin, which is where the web app is served from. A list, when
      // there is one, is matched whole and replaces that rule.
      const accepted =
        allowedRedirectUris.length > 0
          ? allowedRedirectUris.includes(redirectUri)
          : isOnOrigin(redirectUri, publicOrigin);

      if (!accepted) {
        throw new ValidationError([
          validationIssue({
            path: "redirectUri",
            code: "unknown_redirect_uri",
            key: "auth.redirectUri.unknown",
            debugMessage: "This redirect is not one the server knows",
          }),
        ]);
      }

      const state = newToken();
      await repositories.oauthStates.insert(
        {
          state,
          provider,
          redirectUri,
          expiresAt: expiryFrom(now, OAUTH_STATE_TTL_MINUTES * 60),
        },
        now,
      );

      return {
        authorizationUrl: configured.authorizationUrl({
          state,
          redirectUri,
          publicOrigin,
        }),
        state,
      };
    },

    async completeOAuth(provider, request, now = new Date()) {
      const configured = providerOf(provider);

      // Spent here, before anything else is done with the code: the state is what
      // ties this answer to a request of ours, it is good once, and it is good only
      // for the provider and the redirect it was opened with.
      const claimed = await repositories.oauthStates.consume(
        {
          state: request.state,
          provider,
          redirectUri: request.redirectUri,
        },
        now,
      );

      if (!claimed) {
        throw new AppError("oauth_state_invalid");
      }

      const identity = await configured.exchange({
        code: request.code,
        redirectUri: request.redirectUri,
      });

      // Already linked: the shortest path, and the only one that does not care what
      // the address says. `providerUserId` is the identity; the address is a label.
      const existingLink = await repositories.identities.byProviderUser(
        provider,
        identity.providerUserId,
      );

      if (existingLink !== null) {
        const user = await repositories.users.byId(existingLink.userId);
        if (user === null) {
          throw new AppError("unauthorized");
        }

        return openSession(user, now);
      }

      const byEmail = await repositories.users.byEmail(identity.email);

      if (byEmail === null) {
        // Nobody holds that address: a new account, with no password. It can be
        // given one later through `changePassword`, which is why that route takes
        // `currentPassword` as optional.
        const user = await repositories.users.insert(
          {
            email: identity.email,
            displayName: identity.displayName,
            role: "user",
          },
          now,
        );

        await linkIdentity(user.id, provider, identity, now);

        const linked = await repositories.users.byId(user.id);
        return openSession(linked ?? user, now);
      }

      // An account already holds that address and is **not** linked to this
      // identity. Linking it and letting the person in is a decision of the owner
      // of this project, taken knowingly: it rests entirely on the provider having
      // verified the address. The trust is real and it is bounded — a provider that
      // does **not** declare the address verified is refused, because otherwise
      // anyone able to open a provider account with somebody else's address would
      // walk straight into their Nutrevo account.
      if (!identity.emailVerified) {
        throw new AppError("email_taken");
      }

      await linkIdentity(byEmail.id, provider, identity, now);

      const linked = await repositories.users.byId(byEmail.id);
      return openSession(linked ?? byEmail, now);
    },
  };
}

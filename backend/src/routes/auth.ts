/**
 * `auth` — opening an account, signing in, renewing a session, resetting and
 * changing a password, and signing in with a provider.
 *
 * Thin, like every route file: the schemas come from `@nutrevo/contracts`, the work
 * is done by `services/authService.ts`. Nothing here touches Mongo, nothing here
 * hashes anything, and nothing here writes a password or a token to a log.
 */
import {
  AuthProvidersSchema,
  ChangePasswordRequestSchema,
  LoginRequestSchema,
  LoginResponseSchema,
  OAuthCallbackRequestSchema,
  OAuthProviderPathParamsSchema,
  OAuthStartQuerySchema,
  OAuthStartSchema,
  PasswordResetRequestedSchema,
  ProblemSchema,
  RefreshRequestSchema,
  RegisterRequestSchema,
  RequestPasswordResetRequestSchema,
  ResetPasswordRequestSchema,
  SessionUserSchema,
  ValidationProblemSchema,
  z,
} from "@nutrevo/contracts";
import type { FastifyRequest } from "fastify";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { AppError } from "../plugins/errorHandler.js";
import { requestOriginOf } from "../services/publicOrigin.js";
import { userOf } from "./currentUser.js";

/**
 * The body of a `204`, which is no body at all. Declared because the document
 * declares the status and `routes/contract.test.ts` compares the two lists.
 */
const NoContentSchema = z.null();

/** The routes of the `auth` tag. */
/** A header as a single value: Fastify hands a repeated one over as a list. */
function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * The origin the browser reached this service on.
 *
 * nginx overwrites `X-Forwarded-Proto` and `X-Forwarded-Host` on every proxied
 * request (`infra/nginx/templates/nutrevo.conf.template`), so through the gateway
 * they cannot be forged; `requestOriginOf` validates them all the same, because the
 * backend port is also reachable directly from the Mac. The last resort is the
 * `Host` of the request, which is what a backend without a gateway sees.
 */
function publicOriginOfRequest(request: FastifyRequest): string {
  const origin = requestOriginOf({
    forwardedProto: headerValue(request.headers["x-forwarded-proto"]),
    forwardedHost: headerValue(request.headers["x-forwarded-host"]),
    host: request.headers.host,
    protocol: request.protocol,
  });

  if (origin === null) {
    // A request with no usable `Host` at all. There is no honest answer to «where
    // should the provider send the user back to», so none is invented.
    throw new AppError("internal_error");
  }

  return origin;
}

export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    "/api/auth/login",
    {
      schema: {
        operationId: "login",
        tags: ["auth"],
        summary: "Sign in with email and password",
        body: LoginRequestSchema,
        response: {
          200: LoginResponseSchema,
          401: ProblemSchema,
          422: ValidationProblemSchema,
          429: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) =>
      app.auth.login(request.body.email, request.body.password),
  );

  app.post(
    "/api/auth/register",
    {
      schema: {
        operationId: "register",
        tags: ["auth"],
        summary: "Open an account",
        body: RegisterRequestSchema,
        response: {
          201: LoginResponseSchema,
          409: ProblemSchema,
          422: ValidationProblemSchema,
          429: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      // A `LoginResponse`, so whoever registers is already in and the interface
      // never sends them through the sign in form they have just left.
      const session = await app.auth.register(request.body);
      return reply.status(201).send(session);
    },
  );

  app.post(
    "/api/auth/refresh",
    {
      schema: {
        operationId: "refreshSession",
        tags: ["auth"],
        summary: "Trade a refresh token for a new session",
        body: RefreshRequestSchema,
        response: {
          200: LoginResponseSchema,
          401: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => app.auth.refresh(request.body.refreshToken),
  );

  app.get(
    "/api/auth/me",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "getCurrentUser",
        tags: ["auth"],
        summary: "The user behind the current token",
        response: {
          200: SessionUserSchema,
          401: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    (request) => {
      // `requireUser` has run, so the user is there. Checked rather than asserted:
      // a non-null assertion would hide the day a hook stops running.
      if (request.user === undefined) {
        throw new AppError("unauthorized");
      }

      return request.user;
    },
  );

  app.post(
    "/api/auth/password/reset-request",
    {
      schema: {
        operationId: "requestPasswordReset",
        tags: ["auth"],
        summary: "Ask for the email that carries a reset link",
        body: RequestPasswordResetRequestSchema,
        response: {
          202: PasswordResetRequestedSchema,
          422: ValidationProblemSchema,
          429: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      // The same `202` for an address that exists and for one that does not, and
      // the service pays the same cost in both cases. Answering differently — or
      // faster — would turn this route into a way of asking «is this person
      // registered here?».
      const taken = await app.auth.requestPasswordReset(request.body.email);
      return reply.status(202).send(taken);
    },
  );

  app.post(
    "/api/auth/password/reset",
    {
      schema: {
        operationId: "resetPassword",
        tags: ["auth"],
        summary: "Spend a reset token and set a new password",
        body: ResetPasswordRequestSchema,
        response: {
          200: LoginResponseSchema,
          400: ProblemSchema,
          410: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => app.auth.resetPassword(request.body),
  );

  app.post(
    "/api/auth/password/change",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "changePassword",
        tags: ["auth"],
        summary: "Replace the password of the signed in user",
        body: ChangePasswordRequestSchema,
        response: {
          204: NoContentSchema,
          401: ProblemSchema,
          422: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      const user = userOf(request);
      const sessionId = request.sessionId;
      if (sessionId === undefined) {
        // `requireUser` sets it alongside the user; if it is not there the hook did
        // not run, and nothing below may run either.
        throw new AppError("unauthorized");
      }

      await app.auth.changePassword({
        userId: user.id,
        sessionId,
        currentPassword: request.body.currentPassword,
        newPassword: request.body.newPassword,
      });

      return reply.status(204).send(null);
    },
  );

  app.get(
    "/api/auth/providers",
    {
      schema: {
        operationId: "getAuthProviders",
        tags: ["auth"],
        summary: "The identity providers this server is configured for",
        response: {
          200: AuthProvidersSchema,
          500: ProblemSchema,
        },
      },
    },
    // Empty is a normal answer: without keys the interface shows no «sign in with»
    // button at all, which is better than one that cannot work.
    () => app.auth.providers(),
  );

  app.get(
    "/api/auth/oauth/:provider/start",
    {
      schema: {
        operationId: "startOAuth",
        tags: ["auth"],
        summary: "Where to send the user, and the state that must come back",
        params: OAuthProviderPathParamsSchema,
        querystring: OAuthStartQuerySchema,
        response: {
          200: OAuthStartSchema,
          404: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) =>
      app.auth.startOAuth(request.params.provider, {
        redirectUri: request.query.redirectUri,
        // The origin the browser reached us on, not the socket we answer on: the
        // authorization URL has to be one a browser can actually follow, and from
        // an https page an http one is refused as mixed content without a word.
        requestOrigin: publicOriginOfRequest(request),
      }),
  );

  app.post(
    "/api/auth/oauth/:provider/callback",
    {
      schema: {
        operationId: "completeOAuth",
        tags: ["auth"],
        summary: "Trade the provider's code for a session",
        params: OAuthProviderPathParamsSchema,
        body: OAuthCallbackRequestSchema,
        response: {
          200: LoginResponseSchema,
          400: ProblemSchema,
          404: ProblemSchema,
          409: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
          502: ProblemSchema,
        },
      },
    },
    async (request) =>
      app.auth.completeOAuth(request.params.provider, request.body),
  );
};

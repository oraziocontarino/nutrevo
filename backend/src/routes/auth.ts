/**
 * `auth` — signing in, renewing a session, and who the token belongs to.
 *
 * Thin, like every route file: the schemas come from `@nutrevo/contracts`, the work
 * is done by `services/authService.ts`.
 */
import {
  LoginRequestSchema,
  LoginResponseSchema,
  ProblemSchema,
  RefreshRequestSchema,
  SessionUserSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { AppError } from "../plugins/errorHandler.js";

/** The routes of the `auth` tag. */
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
};

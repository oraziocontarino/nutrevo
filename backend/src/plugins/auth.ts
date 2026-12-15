/**
 * Who is asking: `app.requireUser` and `app.requireAdmin`.
 *
 * Both are `preHandler` hooks a route lists in its options. They verify the bearer
 * token, load the user and put it on `request.user`, so a handler reads an identity
 * and never a token.
 */
import type {
  FastifyInstance,
  FastifyRequest,
  preHandlerHookHandler,
} from "fastify";
import { AppError } from "./errorHandler.js";
import {
  createAuthService,
  type AuthService,
  type AuthServiceOptions,
} from "../services/authService.js";
import type { Repositories } from "../repositories/index.js";
import { bearerTokenOf } from "../services/tokens.js";

/** Loads the user of the request, or refuses it. */
async function authenticate(
  auth: AuthService,
  request: FastifyRequest,
): Promise<void> {
  const token = bearerTokenOf(request.headers.authorization);
  if (token === null) {
    throw new AppError("unauthorized");
  }

  const resolved = await auth.resolveAccessToken(token);
  request.user = resolved.user;
  // The session the request came in on, kept because `changePassword` has to spare
  // it while it revokes every other one.
  request.sessionId = resolved.sessionId;
}

/** Decorates the instance with the service and the two guards. */
export function registerAuth(
  app: FastifyInstance,
  repositories: Repositories,
  options: AuthServiceOptions = {},
): void {
  const auth = createAuthService(repositories, options);

  const requireUser: preHandlerHookHandler = async (request) => {
    await authenticate(auth, request);
  };

  const requireAdmin: preHandlerHookHandler = async (request) => {
    await authenticate(auth, request);

    // The role is read off the user, never off the session: taking `admin` away has
    // to take effect at the very next request.
    if (request.user?.role !== "admin") {
      throw new AppError("forbidden");
    }
  };

  app.decorate("auth", auth);
  app.decorate("requireUser", requireUser);
  app.decorate("requireAdmin", requireAdmin);

  // Declared so every request has the property, even the open ones: Fastify wants a
  // decorator to exist before a handler reads it.
  app.decorateRequest("user", undefined);
  app.decorateRequest("sessionId", undefined);
}

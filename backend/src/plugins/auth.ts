/**
 * Who is asking — decided **before** anything else about the request is judged.
 *
 * A route says what it asks of its caller with `config: { auth: "user" }` or
 * `config: { auth: "admin" }`, and **one** `onRequest` hook enforces it for every
 * route at once. A route that says nothing is open.
 *
 * **Why a marker and a single hook, and not a guard listed route by route.** Until
 * December 2026 each route carried `preHandler: app.requireAdmin`, and Fastify runs
 * schema validation **after** `onRequest` but **before** `preHandler`. The result
 * was that an anonymous `POST /api/admin/products/:id/retire` answered `422` about
 * the shape of its body instead of `401`: the service gave a stranger an opinion on
 * a form they were never allowed to fill in, and inverted the precedence of two
 * checks that have one. Eleven of the twenty-two protected routes behaved that way,
 * and the eleven that did not were only the ones with no body to validate.
 *
 * Moving the guard to `onRequest` would have fixed it; declaring it as a marker
 * makes it **unrepeatable**. A decorator named `requireAdmin` does not say which
 * hook it belongs to, so the next route is one autocomplete away from the same bug,
 * and no type would object — `onRequestHookHandler` and `preHandlerHookHandler`
 * have the same signature. With a marker there is no phase to choose: the route
 * declares *what* it needs and this file decides *when* that is checked.
 *
 * `authOrder.test.ts` enumerates the protected operations from the OpenAPI document
 * and demands `401` from an anonymous caller with an empty body, so the ordering is
 * proved without a running stack — which is how it was found in the first place.
 *
 * The hook verifies the bearer token and puts the user on `request.user`, so a
 * handler reads an identity and never a token.
 */
import type { FastifyInstance, FastifyRequest } from "fastify";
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

/** Decorates the instance with the service and installs the one guard. */
export function registerAuth(
  app: FastifyInstance,
  repositories: Repositories,
  options: AuthServiceOptions = {},
): void {
  const auth = createAuthService(repositories, options);

  app.decorate("auth", auth);

  // Declared so every request has the property, even the open ones: Fastify wants a
  // decorator to exist before a handler reads it.
  app.decorateRequest("user", undefined);
  app.decorateRequest("sessionId", undefined);

  app.addHook("onRequest", async (request) => {
    const required = request.routeOptions.config.auth;
    if (required === undefined) {
      return;
    }

    await authenticate(auth, request);

    // The role is read off the user, never off the session: taking `admin` away has
    // to take effect at the very next request.
    if (required === "admin" && request.user?.role !== "admin") {
      throw new AppError("forbidden");
    }
  });
}

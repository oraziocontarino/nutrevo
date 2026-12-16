/**
 * The user of a request, read once and in one place.
 *
 * The `onRequest` guard of `plugins/auth.ts` puts it on the request, but the type keeps it
 * optional — every route is typed the same way, guarded or not. Checking it here
 * rather than asserting it means the day a `preHandler` stops running the service
 * answers `401` instead of crashing with a message about `undefined`.
 */
import type { SessionUser } from "@nutrevo/contracts";
import type { FastifyRequest } from "fastify";
import { AppError } from "../plugins/errorHandler.js";

/** The user behind the token, or the `401` that says there is none. */
export function userOf(request: FastifyRequest): SessionUser {
  if (request.user === undefined) {
    throw new AppError("unauthorized");
  }

  return request.user;
}

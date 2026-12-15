/**
 * `me` — favourites, history and dietary preferences of the signed in user.
 *
 * Every route here goes through `requireUser`, and **no path carries a user
 * identifier**: the user comes from the token. That is not a style choice — a user
 * identifier in a path is an invitation to read somebody else's favourites.
 */
import {
  DietaryPreferencesSchema,
  FavoritePathParamsSchema,
  FavoriteSchema,
  HistoryEntryPathParamsSchema,
  HistoryEntrySchema,
  ListFavoritesResponseSchema,
  ListHistoryResponseSchema,
  PaginationQuerySchema,
  ProblemSchema,
  RecordHistoryEntryRequestSchema,
  UpdateDietaryPreferencesRequestSchema,
  ValidationProblemSchema,
  z,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { userOf } from "./currentUser.js";

/**
 * The body of a `204`, which is no body at all.
 *
 * The schema is declared because the document declares the status, and
 * `routes/contract.test.ts` compares the two lists; Fastify sends nothing for a
 * `204` whatever the schema says.
 */
const NoContentSchema = z.null();

/** The routes of the `me` tag. */
export const meRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/api/me/favorites",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "listFavorites",
        tags: ["me"],
        summary: "The products the user keeps at hand",
        querystring: PaginationQuerySchema,
        response: {
          200: ListFavoritesResponseSchema,
          401: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => app.me.listFavorites(userOf(request), request.query),
  );

  app.put(
    "/api/me/favorites/:productId",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "addFavorite",
        tags: ["me"],
        summary: "Keep a product at hand",
        params: FavoritePathParamsSchema,
        response: {
          201: FavoriteSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          409: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      // `favorite_already_exists` comes from the unique index, not from a read
      // before the write: two taps at once must not both succeed.
      const favorite = await app.me.addFavorite(
        userOf(request),
        request.params.productId,
      );

      return reply.status(201).send(favorite);
    },
  );

  app.delete(
    "/api/me/favorites/:productId",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "removeFavorite",
        tags: ["me"],
        summary: "Stop keeping a product at hand",
        params: FavoritePathParamsSchema,
        response: {
          204: NoContentSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      await app.me.removeFavorite(userOf(request), request.params.productId);
      return reply.status(204).send(null);
    },
  );

  app.get(
    "/api/me/history",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "listHistory",
        tags: ["me"],
        summary: "What the user looked at, most recent first",
        querystring: PaginationQuerySchema,
        response: {
          200: ListHistoryResponseSchema,
          401: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => app.me.listHistory(userOf(request), request.query),
  );

  app.post(
    "/api/me/history",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "recordHistoryEntry",
        tags: ["me"],
        summary: "Write down that the user looked at a product",
        body: RecordHistoryEntryRequestSchema,
        response: {
          201: HistoryEntrySchema,
          401: ProblemSchema,
          404: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      const entry = await app.me.recordHistory(
        userOf(request),
        request.body.productId,
        request.body.source,
      );

      return reply.status(201).send(entry);
    },
  );

  app.delete(
    "/api/me/history/:entryId",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "deleteHistoryEntry",
        tags: ["me"],
        summary: "Forget one line of history",
        params: HistoryEntryPathParamsSchema,
        response: {
          204: NoContentSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      // Somebody else's line reads exactly like one that is not there: the user
      // identifier is in the query of the repository, not checked afterwards.
      await app.me.deleteHistoryEntry(userOf(request), request.params.entryId);
      return reply.status(204).send(null);
    },
  );

  app.get(
    "/api/me/preferences",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "getDietaryPreferences",
        tags: ["me"],
        summary: "What the user wants kept out of the food they are shown",
        response: {
          200: DietaryPreferencesSchema,
          401: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => app.me.preferences(userOf(request)),
  );

  app.put(
    "/api/me/preferences",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "updateDietaryPreferences",
        tags: ["me"],
        summary: "Change the dietary preferences",
        body: UpdateDietaryPreferencesRequestSchema,
        response: {
          200: DietaryPreferencesSchema,
          401: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // The whole set is replaced: what the body leaves out is cleared.
    async (request) => app.me.replacePreferences(userOf(request), request.body),
  );
};

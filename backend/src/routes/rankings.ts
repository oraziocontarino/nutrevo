/**
 * `rankings` — the best of a category, read and nothing else.
 *
 * Both are open: a ranking is as public as the product sheets it lists. Here one
 * **sorts**, one does not judge: the order is the `overallScore` already stored on
 * each evaluation, and nothing on this path recomputes a score.
 *
 * There is no invite, no unlocking and no mechanic of any kind around a ranking.
 */
import {
  ListRankingCategoriesResponseSchema,
  ProblemSchema,
  RankingPathParamsSchema,
  RankingQuerySchema,
  RankingSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

/** The routes of the `rankings` tag. */
export const rankingRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/api/rankings",
    {
      schema: {
        operationId: "listRankingCategories",
        tags: ["rankings"],
        summary: "The rankings there are to read",
        response: {
          200: ListRankingCategoriesResponseSchema,
          500: ProblemSchema,
        },
      },
    },
    async () => app.discovery.listRankingCategories(),
  );

  app.get(
    "/api/rankings/:categoryKey",
    {
      schema: {
        operationId: "getRanking",
        tags: ["rankings"],
        summary: "The best of one category",
        params: RankingPathParamsSchema,
        querystring: RankingQuerySchema,
        response: {
          200: RankingSchema,
          404: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) =>
      app.discovery.getRanking(request.params.categoryKey, request.query),
  );
};

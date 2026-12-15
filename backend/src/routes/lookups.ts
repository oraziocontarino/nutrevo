/**
 * `lookups` — searching for a product the catalogue does not know yet.
 *
 * All three need a token: the lookup is the only operation with a marginal cost,
 * because it may reach the AI, and it sits behind an identity so a limit can be put
 * on it per user. Thin, like every route file: the work is `services/lookupService`.
 */
import {
  CreateLookupRequestSchema,
  LookupPathParamsSchema,
  LookupResultSchema,
  ProblemSchema,
  SelectCandidateRequestSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { userOf } from "./currentUser.js";

/** The routes of the `lookups` tag. */
export const lookupRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    "/api/lookups",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "createLookup",
        tags: ["lookups"],
        summary: "Search for a product that is not in the catalogue",
        body: CreateLookupRequestSchema,
        response: {
          201: LookupResultSchema,
          401: ProblemSchema,
          413: ProblemSchema,
          422: ValidationProblemSchema,
          429: ProblemSchema,
          500: ProblemSchema,
          502: ProblemSchema,
          503: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      const result = await app.lookups.createLookup(
        userOf(request),
        request.body,
      );

      return reply.status(201).send(result);
    },
  );

  app.get(
    "/api/lookups/:lookupId",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "getLookup",
        tags: ["lookups"],
        summary: "Read a search again",
        params: LookupPathParamsSchema,
        response: {
          200: LookupResultSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          410: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // A lookup of another user answers `lookup_not_found`, never `403`: see
    // `docs/tech/API.md`. The service decides it, so no route can forget to.
    async (request) =>
      app.lookups.getLookup(userOf(request), request.params.lookupId),
  );

  app.post(
    "/api/lookups/:lookupId/select",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "selectLookupCandidate",
        tags: ["lookups"],
        summary: "Choose one of the candidates, or none of them",
        params: LookupPathParamsSchema,
        body: SelectCandidateRequestSchema,
        response: {
          200: LookupResultSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          410: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) =>
      app.lookups.selectLookupCandidate(
        userOf(request),
        request.params.lookupId,
        request.body.choice,
      ),
  );
};

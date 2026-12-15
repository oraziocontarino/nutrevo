/**
 * `reviewEdits` — proposing a change to an evaluation, and reading the decided ones.
 *
 * Proposing needs a token; reading does not, because it is part of the evaluation and
 * the evaluation is open. The read serves **only decided proposals**: a `pending` one
 * belongs to whoever wrote it until an administrator decides, and the filter that says
 * so is in the query of the repository, not in a `filter()` here.
 */
import {
  EvaluationPathParamsSchema,
  ListDecidedReviewEditsResponseSchema,
  PaginationQuerySchema,
  ProblemSchema,
  ReviewEditSchema,
  SubmitReviewEditRequestSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { userOf } from "./currentUser.js";

/** The routes of the `reviewEdits` tag. */
export const reviewEditRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    "/api/evaluations/:evaluationId/edits",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "submitReviewEdit",
        tags: ["reviewEdits"],
        summary: "Propose a change to an evaluation",
        params: EvaluationPathParamsSchema,
        body: SubmitReviewEditRequestSchema,
        response: {
          201: ReviewEditSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          413: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      // Born `pending`, and the published evaluation is not touched.
      const edit = await app.reviewEdits.submit(
        userOf(request),
        request.params.evaluationId,
        request.body,
      );

      return reply.status(201).send(edit);
    },
  );

  app.get(
    "/api/evaluations/:evaluationId/edits",
    {
      schema: {
        operationId: "listEvaluationReviewEdits",
        tags: ["reviewEdits"],
        summary: "The proposals already decided on an evaluation",
        params: EvaluationPathParamsSchema,
        querystring: PaginationQuerySchema,
        response: {
          200: ListDecidedReviewEditsResponseSchema,
          404: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) =>
      app.reviewEdits.listForEvaluation(
        request.params.evaluationId,
        request.query,
      ),
  );
};

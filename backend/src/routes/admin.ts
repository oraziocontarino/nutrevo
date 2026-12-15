/**
 * `admin` — the administrator's queue of proposals.
 *
 * Every route goes through `requireAdmin`: a valid token and the `admin` role, or
 * `403`. This is the only tag that reads `ReviewEdit` rather than
 * `DecidedReviewEdit`, because the queue is made of the pending ones.
 */
import {
  ListReviewEditsQuerySchema,
  ListReviewEditsResponseSchema,
  ProblemSchema,
  RejectReviewEditRequestSchema,
  ReviewEditPathParamsSchema,
  ReviewEditSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { userOf } from "./currentUser.js";

/** The routes of the `admin` tag. */
export const adminRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/api/admin/review-edits",
    {
      preHandler: app.requireAdmin,
      schema: {
        operationId: "listReviewEdits",
        tags: ["admin"],
        summary: "The queue of proposals",
        querystring: ListReviewEditsQuerySchema,
        response: {
          200: ListReviewEditsResponseSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => app.reviewEdits.listQueue(request.query),
  );

  app.post(
    "/api/admin/review-edits/:reviewEditId/approve",
    {
      preHandler: app.requireAdmin,
      schema: {
        operationId: "approveReviewEdit",
        tags: ["admin"],
        summary: "Approve a proposal",
        params: ReviewEditPathParamsSchema,
        response: {
          200: ReviewEditSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          404: ProblemSchema,
          409: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // Creates the next version of the evaluation. The previous one stays, and
    // `resultingEvaluationId` points at the new one.
    async (request) =>
      app.reviewEdits.approve(userOf(request), request.params.reviewEditId),
  );

  app.post(
    "/api/admin/review-edits/:reviewEditId/reject",
    {
      preHandler: app.requireAdmin,
      schema: {
        operationId: "rejectReviewEdit",
        tags: ["admin"],
        summary: "Reject a proposal",
        params: ReviewEditPathParamsSchema,
        body: RejectReviewEditRequestSchema,
        response: {
          200: ReviewEditSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          404: ProblemSchema,
          409: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // A rejection is a status, never a deletion.
    async (request) =>
      app.reviewEdits.reject(
        userOf(request),
        request.params.reviewEditId,
        request.body.reason,
      ),
  );
};

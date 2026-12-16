/**
 * `productReports` — reporting a product as wrong.
 *
 * One route, and it needs a token: a report carries a person, both so the limit can
 * be per (person, product) and so an administrator reading the queue knows who they
 * are reading.
 *
 * **It writes nothing but the report.** The product stays exactly as visible as it
 * was; the queue of the panel is the only place the report is ever seen.
 */
import {
  CreateProductReportRequestSchema,
  ProblemSchema,
  ProductPathParamsSchema,
  ProductReportSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { userOf } from "./currentUser.js";

/** The routes of the `productReports` tag. */
export const productReportRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    "/api/products/:productId/reports",
    {
      preHandler: app.requireUser,
      schema: {
        operationId: "reportProduct",
        tags: ["productReports"],
        summary: "Report a product as wrong",
        params: ProductPathParamsSchema,
        body: CreateProductReportRequestSchema,
        response: {
          201: ProductReportSchema,
          401: ProblemSchema,
          404: ProblemSchema,
          409: ProblemSchema,
          413: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request, reply) => {
      const report = await app.productReports.report(
        userOf(request),
        request.params.productId,
        request.body,
      );

      return reply.status(201).send(report);
    },
  );
};

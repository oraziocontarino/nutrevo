/**
 * `admin` — the administration panel: two queues, and the two things that may be
 * done to a product.
 *
 * Every route declares `config: { auth: "admin" }`: a valid token and the `admin`
 * role, or
 * `403`. This is the only tag that reads `ReviewEdit` rather than
 * `DecidedReviewEdit`, because the queue is made of the pending ones, and the only
 * one that ever carries `openReportCount`.
 *
 * **`403` and not `404`, and the difference from `getLookup` is the point.** A
 * lookup answers `404` to anybody but its owner because a `403` would confirm that
 * somebody else's search exists — that is per-object ownership, and the existence of
 * the object is the secret. Here nothing is secret: these paths are in the public
 * OpenAPI document, so pretending they do not exist would hide nothing and would
 * tell an administrator whose role was just taken away that the panel has vanished.
 * No data crosses either way: the `onRequest` guard refuses before the body is
 * even validated, so an anonymous caller is told `401` and nothing about the form.
 */
import {
  CreateProductRequestSchema,
  CreateProductResponseSchema,
  DuplicateProductProblemSchema,
  ExtractProductRequestSchema,
  ExtractProductResponseSchema,
  ListProductReportsQuerySchema,
  ListProductReportsResponseSchema,
  ListReviewEditsQuerySchema,
  ListReviewEditsResponseSchema,
  ProblemSchema,
  ProductChangeSchema,
  ProductPathParamsSchema,
  ProductReportPathParamsSchema,
  ProductReportSchema,
  ProviderUsageReportSchema,
  RejectReviewEditRequestSchema,
  RetireProductRequestSchema,
  ReviewEditPathParamsSchema,
  ReviewEditSchema,
  UpdateProductReportStatusRequestSchema,
  UpdateProductRequestSchema,
  UpdateProductResponseSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { userOf } from "./currentUser.js";

/** The routes of the `admin` tag. */
export const adminRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/api/admin/review-edits",
    {
      config: { auth: "admin" },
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
      config: { auth: "admin" },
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
      config: { auth: "admin" },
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

  app.get(
    "/api/admin/product-reports",
    {
      config: { auth: "admin" },
      schema: {
        operationId: "listProductReports",
        tags: ["admin"],
        summary: "The queue of reports",
        querystring: ListProductReportsQuerySchema,
        response: {
          200: ListProductReportsResponseSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // `openReportCount` is on every line here, and on no line anywhere else: a
    // count of complaints on a public sheet would be a pillory.
    async (request) => app.productReports.listQueue(request.query),
  );

  app.post(
    "/api/admin/product-reports/:reportId/status",
    {
      config: { auth: "admin" },
      schema: {
        operationId: "setProductReportStatus",
        tags: ["admin"],
        summary: "Move a report",
        params: ProductReportPathParamsSchema,
        body: UpdateProductReportStatusRequestSchema,
        response: {
          200: ProductReportSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          404: ProblemSchema,
          409: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // Closing is a status with a note, never a deletion.
    async (request) =>
      app.productReports.setStatus(
        userOf(request),
        request.params.reportId,
        request.body,
      ),
  );

  app.post(
    "/api/admin/products",
    {
      config: { auth: "admin" },
      schema: {
        operationId: "createProduct",
        tags: ["admin"],
        summary: "Catalogue a product by hand",
        body: CreateProductRequestSchema,
        response: {
          201: CreateProductResponseSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          409: DuplicateProductProblemSchema,
          413: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // The gate, the duplicate check, the first evaluation and the cache are all in
    // the service: a second caller of it inherits them.
    async (request, reply) => {
      const created = await app.productAdmin.create(
        userOf(request),
        request.body,
      );
      return reply.status(201).send(created);
    },
  );

  app.post(
    "/api/admin/products/extract",
    {
      config: { auth: "admin" },
      schema: {
        operationId: "extractProduct",
        tags: ["admin"],
        summary: "Read a product page into a draft",
        body: ExtractProductRequestSchema,
        response: {
          200: ExtractProductResponseSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
          503: ProblemSchema,
        },
      },
    },
    // A draft and nothing else: the person reads it and saves it with the route above.
    async (request) => app.productAdmin.extract(request.body.url),
  );

  app.post(
    "/api/admin/products/:productId/retire",
    {
      config: { auth: "admin" },
      schema: {
        operationId: "retireProduct",
        tags: ["admin"],
        summary: "Withdraw a product",
        params: ProductPathParamsSchema,
        body: RetireProductRequestSchema,
        response: {
          200: ProductChangeSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          404: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // Out of every public answer, still in the collection — and the next scan of
    // its barcode does not bring it back. Both promises live in the service.
    async (request) =>
      app.productAdmin.retire(
        userOf(request),
        request.params.productId,
        request.body.reason,
      ),
  );

  app.patch(
    "/api/admin/products/:productId",
    {
      config: { auth: "admin" },
      schema: {
        operationId: "updateProduct",
        tags: ["admin"],
        summary: "Correct a product",
        params: ProductPathParamsSchema,
        body: UpdateProductRequestSchema,
        response: {
          200: UpdateProductResponseSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          404: ProblemSchema,
          413: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // Produces the next version of the evaluation; the previous one stays.
    async (request) =>
      app.productAdmin.update(
        userOf(request),
        request.params.productId,
        request.body,
      ),
  );

  app.get(
    "/api/admin/usage",
    {
      config: { auth: "admin" },
      schema: {
        operationId: "getProviderUsage",
        tags: ["admin"],
        summary: "What the outside services have cost us this month",
        response: {
          200: ProviderUsageReportSchema,
          401: ProblemSchema,
          403: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // Our own ledger, not the provider's balance: see `ProviderUsageReport`.
    async () => app.usage.report(),
  );
};

/**
 * `products` — the catalogue and its evaluations.
 *
 * All three are **open**: a product sheet is made to be indexed, linked and shown to
 * someone who has not signed up yet, so none of them goes through `requireUser`.
 * See `docs/tech/API.md`, «Chi può chiamare cosa».
 */
import {
  EvaluationSchema,
  ListAlternativesResponseSchema,
  ListProductsQuerySchema,
  ListProductsResponseSchema,
  PaginationQuerySchema,
  ProblemSchema,
  ProductPathParamsSchema,
  ProductSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { AppError } from "../plugins/errorHandler.js";

/** The routes of the `products` tag that this wave serves. */
export const productRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/api/products",
    {
      schema: {
        operationId: "listProducts",
        tags: ["products"],
        summary: "List the catalogue",
        querystring: ListProductsQuerySchema,
        response: {
          200: ListProductsResponseSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // An empty catalogue, or a search that matches nothing, is a page with no items
    // and a `200`. «Nothing found» is an expected condition, not an error.
    async (request) => app.repositories.products.list(request.query),
  );

  app.get(
    "/api/products/:productId",
    {
      schema: {
        operationId: "getProduct",
        tags: ["products"],
        summary: "Read one product with its recipe",
        params: ProductPathParamsSchema,
        response: {
          200: ProductSchema,
          404: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => {
      const product = await app.repositories.products.byId(
        request.params.productId,
      );

      if (product === null) {
        throw new AppError("product_not_found");
      }

      return product;
    },
  );

  app.get(
    "/api/products/:productId/evaluation",
    {
      schema: {
        operationId: "getProductEvaluation",
        tags: ["products"],
        summary: "The current evaluation of a product",
        params: ProductPathParamsSchema,
        response: {
          200: EvaluationSchema,
          404: ProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    async (request) => {
      const evaluation = await app.repositories.evaluations.currentForProduct(
        request.params.productId,
      );

      // `evaluation_not_found` covers both «no such product» and «not judged yet»:
      // the contract declares that one code for this operation, and telling the two
      // apart would say something about a product that may not exist.
      if (evaluation === null) {
        throw new AppError("evaluation_not_found");
      }

      return evaluation;
    },
  );

  app.get(
    "/api/products/:productId/alternatives",
    {
      schema: {
        operationId: "listProductAlternatives",
        tags: ["products"],
        summary: "Products worth looking at instead of this one",
        params: ProductPathParamsSchema,
        querystring: PaginationQuerySchema,
        response: {
          200: ListAlternativesResponseSchema,
          404: ProblemSchema,
          422: ValidationProblemSchema,
          500: ProblemSchema,
        },
      },
    },
    // Same species and same category, better score, ordered by score. A read, not
    // a judgement: nothing here recomputes anything.
    async (request) =>
      app.discovery.listAlternatives(request.params.productId, request.query),
  );
};

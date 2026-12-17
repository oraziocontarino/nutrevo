/**
 * `scan` — tidying up what the camera read off the front of a pack.
 *
 * One route, behind a token, limited per person: it is the only part of the
 * scanning screen with a marginal cost. Thin, like every route file here: the work
 * is `services/scanService`.
 *
 * **No image reaches this file, or any other.** The optical recognition happens on
 * the device — in the browser and on the phone alike — and only the text it
 * produced is sent. There is nothing here to cap in size, nothing to sniff for a
 * format, and no frame of somebody's home anywhere in the path.
 */
import {
  RefineScanTextRequestSchema,
  ProblemSchema,
  ScanRefinementSchema,
  ValidationProblemSchema,
} from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { userOf } from "./currentUser.js";

/** The routes of the `scan` tag. */
export const scanRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post(
    "/api/scan/refinements",
    {
      config: { auth: "user" },
      schema: {
        operationId: "refineScanText",
        tags: ["scan"],
        summary: "Tidy up what the camera read off a pack",
        body: RefineScanTextRequestSchema,
        response: {
          200: ScanRefinementSchema,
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
    async (request) => app.scan.refine(userOf(request).id, request.body),
  );
};

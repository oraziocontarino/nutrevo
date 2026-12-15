/**
 * `health` — whether the service is alive.
 *
 * Open on purpose: nginx and `tools/stack status` call it, and neither of them has a
 * token. The answer is declared with `HealthSchema`, like every other answer.
 */
import { HealthSchema, ProblemSchema, type Health } from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

/** The version the service reports. Replaced by the release when there is one. */
export const SERVICE_VERSION = "0.0.0";

/** The routes of the `health` tag. */
export const healthRoutes: FastifyPluginAsyncZod = async (app) => {
  const startedAt = Date.now();

  app.get(
    "/api/health",
    {
      schema: {
        operationId: "getHealth",
        tags: ["health"],
        summary: "Whether the service is alive",
        response: {
          200: HealthSchema,
          500: ProblemSchema,
          503: ProblemSchema,
        },
      },
    },
    (): Health => ({
      status: "ok",
      version: SERVICE_VERSION,
      uptimeSeconds: (Date.now() - startedAt) / 1000,
    }),
  );
};

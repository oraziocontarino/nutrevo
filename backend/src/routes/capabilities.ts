/**
 * `getCapabilities` — what this installation is able to do.
 *
 * Open, like `health`, and for the opposite reason: a screen reads it to decide what
 * to draw. The answer is the object built once at boot, booleans only.
 */
import { CapabilitiesSchema, ProblemSchema } from "@nutrevo/contracts";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";

/** The routes of the `capabilities` tag. */
export const capabilitiesRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get(
    "/api/capabilities",
    {
      schema: {
        operationId: "getCapabilities",
        tags: ["capabilities"],
        summary: "What this installation is able to do",
        response: {
          200: CapabilitiesSchema,
          500: ProblemSchema,
        },
      },
    },
    () => app.capabilities,
  );
};

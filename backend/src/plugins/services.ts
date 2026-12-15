/**
 * The application services, built once and hung on the instance.
 *
 * Two of the four decisions here are injectable, and both for the same reason — a
 * test must be able to replace them without the production path changing shape:
 *
 *  - **the AI provider.** `fake` by default, so the project works without a key; a
 *    test may hand over one of its own, such as the provider that throws the moment
 *    it is called, which is how «a product already in the catalogue never reaches the
 *    AI» is proved rather than asserted;
 *  - **the task runner.** Deferred in production, so `createLookup` answers `pending`
 *    at once; inline under `NODE_ENV=test`, so the search is over before `run`
 *    resolves and no test ever waits on a clock.
 */
import type { FastifyInstance } from "fastify";
import type { AppConfig } from "../config.js";
import type { Repositories } from "../repositories/index.js";
import { createAiProvider, type AiProvider } from "../services/ai/index.js";
import { createDiscoveryService } from "../services/discoveryService.js";
import { createLookupService } from "../services/lookupService.js";
import { createMeService } from "../services/meService.js";
import { createReviewEditService } from "../services/reviewEditService.js";
import {
  deferredTaskRunner,
  inlineTaskRunner,
  type TaskRunner,
} from "../services/taskRunner.js";

/** What the services are built on, and what a caller may replace. */
export interface ServicesOptions {
  readonly config: AppConfig;
  readonly repositories: Repositories;
  readonly ai?: AiProvider;
  readonly taskRunner?: TaskRunner;
}

/** Decorates the instance with every service the routes call. */
export function registerServices(
  app: FastifyInstance,
  options: ServicesOptions,
): void {
  const { config, repositories } = options;

  const ai =
    options.ai ??
    createAiProvider(config, repositories.aiCalls, (error: unknown) => {
      // The ledger failing must not fail a lookup; it must still be visible.
      app.log.warn({ err: error }, "the AI call could not be recorded");
    });

  const reportFailure = (error: unknown): void => {
    app.log.error({ err: error }, "background work failed");
  };

  const taskRunner =
    options.taskRunner ??
    (config.nodeEnv === "test"
      ? inlineTaskRunner(reportFailure)
      : deferredTaskRunner(reportFailure));

  app.decorate("ai", ai);
  app.decorate("taskRunner", taskRunner);
  app.decorate(
    "lookups",
    createLookupService({
      repositories,
      ai,
      taskRunner,
      lookups: config.lookups,
    }),
  );
  app.decorate("reviewEdits", createReviewEditService(repositories));
  app.decorate("discovery", createDiscoveryService(repositories));
  app.decorate("me", createMeService(repositories));
}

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
import {
  createCacheStore,
  createNullCacheStore,
  protectCache,
  type CacheStore,
} from "../services/cache/index.js";
import { createDiscoveryService } from "../services/discoveryService.js";
import {
  createDiscoveryChain,
  createPageExtractor,
  type ProductDiscovery,
  type RecipeFromPage,
} from "../services/discovery/index.js";
import { createLookupService } from "../services/lookupService.js";
import { createMeService } from "../services/meService.js";
import { createProductAdminService } from "../services/productAdminService.js";
import { createProductReportService } from "../services/productReportService.js";
import { createReviewEditService } from "../services/reviewEditService.js";
import { createScanService } from "../services/scanService.js";
import {
  createScanRefinerFrom,
  type ScanRefiner,
} from "../services/scan/index.js";
import { createUsageService } from "../services/usageService.js";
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
  /** The cache of step 1. Absent means the one that remembers nothing. */
  readonly cache?: CacheStore;
  /** The whole chain, handed over by a test that wants one of its own. */
  readonly productDiscovery?: ProductDiscovery;
  /**
   * The one `fetch` every outside step of the chain goes through.
   *
   * Under `NODE_ENV=test` and with nothing handed over, it is a `fetch` that refuses
   * — so no test of this project can reach the network by forgetting to inject one.
   */
  readonly fetchImpl?: typeof fetch;
  /** The reader of a product page; `null` is «no model configured». */
  readonly pageExtractor?: RecipeFromPage | null;
  /** The refiner of a camera reading; `null` is «no model configured». */
  readonly scanRefiner?: ScanRefiner | null;
}

/**
 * The `fetch` the tests get: one that refuses before a packet is sent.
 *
 * A step of the chain that meets it treats the refusal as «nothing found», which is
 * exactly what a test wants, and no test can accidentally depend on Open Pet Food
 * Facts being up.
 */
export function refusingFetch(): typeof fetch {
  return async () => {
    throw new Error("no network in tests: inject a fetch of your own");
  };
}

/** Decorates the instance with every service the routes call. */
export function registerServices(
  app: FastifyInstance,
  options: ServicesOptions,
): void {
  const { config, repositories } = options;

  /** The ledger failing must not fail a lookup; it must still be visible. */
  const onLedgerError = (error: unknown): void => {
    app.log.warn({ err: error }, "a call could not be recorded in the ledger");
  };

  const fetchImpl =
    options.fetchImpl ??
    (config.nodeEnv === "test" ? refusingFetch() : undefined);

  const ai =
    options.ai ??
    createAiProvider(config, repositories.aiCalls, onLedgerError, fetchImpl);

  const reportFailure = (error: unknown): void => {
    app.log.error({ err: error }, "background work failed");
  };

  const taskRunner =
    options.taskRunner ??
    (config.nodeEnv === "test"
      ? inlineTaskRunner(reportFailure)
      : deferredTaskRunner(reportFailure));

  // A cache is never a reason to refuse a boot: no URL means the one that remembers
  // nothing, and every read is a miss.
  // Wrapped even when a test hands one over: the promise that a cache cannot fail a
  // request belongs to the port, not to each implementation of it.
  const cache = protectCache(
    options.cache ??
      (config.nodeEnv === "test"
        ? createNullCacheStore()
        : createCacheStore(config, {
            onStateChange: (message) => {
              app.log.warn({ cache: "redis" }, message);
            },
          })),
  );

  const productDiscovery =
    options.productDiscovery ??
    createDiscoveryChain({
      config,
      cache,
      misses: repositories.lookupMisses,
      aiCalls: repositories.aiCalls,
      searchCalls: repositories.searchCalls,
      onLedgerError,
      ...(fetchImpl === undefined ? {} : { fetchImpl }),
      // `info`, not `debug`: the logger runs at `info`, and a chain nobody can read
      // is how a scan that found nothing took a session of reading Mongo to explain.
      log: (message, detail) => {
        app.log.info(detail ?? {}, message);
      },
    });

  /**
   * «Everything we remember about this barcode is out of date.»
   *
   * One function, built once and handed to every service that may change a
   * product, so the invalidation is not a line at the bottom of a route that the
   * next route forgets. It is also the single place that knows a product without
   * a barcode has nothing cached to drop: a quiet no-op, not a failure.
   */
  const onProductChanged = async (barcode: string): Promise<void> => {
    await productDiscovery.forget(barcode);
  };

  app.decorate("ai", ai);
  app.decorate("taskRunner", taskRunner);
  app.decorate("cache", cache);
  app.decorate("productDiscovery", productDiscovery);
  app.decorate(
    "lookups",
    createLookupService({
      repositories,
      ai,
      discovery: productDiscovery,
      taskRunner,
      lookups: config.lookups,
      log: (message, detail) => {
        app.log.info(detail ?? {}, message);
      },
    }),
  );
  app.decorate(
    "reviewEdits",
    createReviewEditService(repositories, {
      // The invalidation point. An approved proposal writes a new version of an
      // evaluation; nothing cached about that product may be served again.
      onProductChanged,
    }),
  );
  app.decorate("productReports", createProductReportService(repositories));
  // Built once: what the administrator's form can do and what `getCapabilities`
  // says it can do are the same fact, read from the same object.
  const pageExtractor =
    options.pageExtractor !== undefined
      ? options.pageExtractor
      : createPageExtractor(config, {
          aiCalls: repositories.aiCalls,
          onLedgerError,
          ...(fetchImpl === undefined ? {} : { fetchImpl }),
          log: (message, detail) => {
            app.log.info(detail ?? {}, message);
          },
        });

  // Built from the same configuration as the page extractor, and `null` for the
  // same reason: no model, no refinement. The scanning screen reads the capability
  // and simply does not start its optical reader, which is why this has to be a
  // fact published at boot and not an error discovered after somebody has framed a
  // box.
  const scanRefiner =
    options.scanRefiner !== undefined
      ? options.scanRefiner
      : createScanRefinerFrom(config, {
          aiCalls: repositories.aiCalls,
          onLedgerError,
          ...(fetchImpl === undefined ? {} : { fetchImpl }),
          log: (message, detail) => {
            app.log.info(detail ?? {}, message);
          },
        });

  app.decorate(
    "scan",
    createScanService({
      refiner: scanRefiner,
      rateLimits: repositories.rateLimits,
    }),
  );

  app.decorate("capabilities", {
    pageReading: pageExtractor !== null,
    textRefinement: scanRefiner !== null,
    // Step 5 is a search *and* one call to the model: one without the other finds nothing.
    webSearch:
      config.search.provider !== "none" && config.ai.provider !== "none",
  });
  app.decorate(
    "productAdmin",
    createProductAdminService({
      repositories,
      ai,
      // The same reader step 5 uses, built from the same configuration and written to
      // the same ledger of the model: a page an administrator pastes costs what a
      // page the chain found costs, and shows up in the same place.
      pageExtractor,
      ...(fetchImpl === undefined ? {} : { fetchImpl }),
      // Same hook, for the same reason: withdrawing a product and correcting one
      // both make every cached answer about its barcode a lie.
      onProductChanged,
    }),
  );
  app.decorate("discovery", createDiscoveryService(repositories));
  app.decorate("me", createMeService(repositories));
  app.decorate("usage", createUsageService({ repositories, config }));
}

/**
 * A whole service, on a Mongo in memory, driven with `app.inject`.
 *
 * No port, no network, no real instance: this is what every route test builds.
 */
import type { FastifyInstance } from "fastify";
import { buildApp, type BuildAppOptions } from "../app.js";
import { parseConfig, type AppConfig } from "../config.js";
import { startTestMongo, type TestMongo } from "./mongo.js";

/** The service and the Mongo it runs on, with one call to take both down. */
export interface TestApp {
  readonly app: FastifyInstance;
  readonly mongo: TestMongo;
  readonly config: AppConfig;
  stop(): Promise<void>;
}

/**
 * A configuration that needs nothing from the machine the test runs on.
 *
 * The AI provider is left at its default, which is `none`: a test that wants the
 * fake catalogue asks for it with `testConfig({ NUTREVO_AI_PROVIDER: "fake" })`, the
 * same way a machine does. Nothing is invented unless somebody wrote down that they
 * wanted inventions.
 */
export function testConfig(overrides: NodeJS.ProcessEnv = {}): AppConfig {
  return parseConfig({
    NODE_ENV: "test",
    // Never read: `buildApp` is handed an open connection. Present so the shape of
    // the configuration is the real one.
    NUTREVO_MONGO_URI: "mongodb://127.0.0.1:27017/db_nutrevo_unused",
    NUTREVO_APP_DB: "db_nutrevo_unused",
    ...overrides,
  });
}

/** What a test may replace in the service it builds. */
export type TestAppOptions = Pick<
  BuildAppOptions,
  | "ai"
  | "taskRunner"
  | "passwordResetDelivery"
  | "cache"
  | "productDiscovery"
  | "fetchImpl"
  | "pageExtractor"
  | "scanRefiner"
> & {
  /** A configuration of its own, for the tests of the cost guard. */
  readonly config?: AppConfig;
};

/**
 * Builds the service on a throwaway Mongo.
 *
 * `NODE_ENV=test`, so the task runner is the inline one: the search behind a
 * `pending` lookup is finished before `createLookup` answers, and no test waits on
 * a clock.
 */
export async function startTestApp(
  overrides: TestAppOptions = {},
): Promise<TestApp> {
  const mongo = await startTestMongo();
  const config = overrides.config ?? testConfig();

  const app = await buildApp({
    config,
    mongo: { client: mongo.client, db: mongo.db },
    logger: false,
    ...(overrides.ai === undefined ? {} : { ai: overrides.ai }),
    ...(overrides.taskRunner === undefined
      ? {}
      : { taskRunner: overrides.taskRunner }),
    ...(overrides.passwordResetDelivery === undefined
      ? {}
      : { passwordResetDelivery: overrides.passwordResetDelivery }),
    ...(overrides.cache === undefined ? {} : { cache: overrides.cache }),
    ...(overrides.productDiscovery === undefined
      ? {}
      : { productDiscovery: overrides.productDiscovery }),
    ...(overrides.fetchImpl === undefined
      ? {}
      : { fetchImpl: overrides.fetchImpl }),
    ...(overrides.pageExtractor === undefined
      ? {}
      : { pageExtractor: overrides.pageExtractor }),
    ...(overrides.scanRefiner === undefined
      ? {}
      : { scanRefiner: overrides.scanRefiner }),
  });

  return {
    app,
    mongo,
    config,
    async stop() {
      await app.close();
      await mongo.stop();
    },
  };
}

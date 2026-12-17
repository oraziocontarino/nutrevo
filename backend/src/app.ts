/**
 * The service, built but not listening.
 *
 * `buildApp` returns a Fastify instance that has everything registered and no socket
 * open. That is what makes the tests possible without a port: they hand it a
 * connection to `mongodb-memory-server` and drive it with `app.inject`. Listening is
 * the job of the process, and happens at the bottom of this file, only when the file
 * is run directly.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import cors from "@fastify/cors";
import swagger from "@fastify/swagger";
import Fastify, { type FastifyInstance } from "fastify";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import {
  ConfigError,
  loadConfig,
  redactConfig,
  redactMongoUri,
  type AppConfig,
} from "./config.js";
import { registerAuth } from "./plugins/auth.js";
import { registerErrorHandler } from "./plugins/errorHandler.js";
import { registerMongo, type MongoConnection } from "./plugins/mongo.js";
import { registerServices } from "./plugins/services.js";
import type { RecipeFromPage } from "./services/discovery/index.js";
import type { ScanRefiner } from "./services/scan/index.js";
import { adminRoutes } from "./routes/admin.js";
import { authRoutes } from "./routes/auth.js";
import { capabilitiesRoutes } from "./routes/capabilities.js";
import { healthRoutes } from "./routes/health.js";
import { lookupRoutes } from "./routes/lookups.js";
import { meRoutes } from "./routes/me.js";
import { fakeOAuthRoutes } from "./routes/oauthFake.js";
import { petRoutes } from "./routes/pets.js";
import { productReportRoutes } from "./routes/productReports.js";
import { productRoutes } from "./routes/products.js";
import { rankingRoutes } from "./routes/rankings.js";
import { scanRoutes } from "./routes/scan.js";
import { reviewEditRoutes } from "./routes/reviewEdits.js";
import type { AiProvider } from "./services/ai/index.js";
import type { CacheStore } from "./services/cache/index.js";
import type { ProductDiscovery } from "./services/discovery/index.js";
import { createOAuthProviders } from "./services/oauth/index.js";
import {
  consolePasswordResetDelivery,
  noopPasswordResetDelivery,
  type PasswordResetDelivery,
} from "./services/passwordResetDelivery.js";
import type { TaskRunner } from "./services/taskRunner.js";

/** The document the frontend generates its client from, as it is served. */
export const OPENAPI_DOCUMENT_PATH = fileURLToPath(
  new URL("../../contracts/openapi.json", import.meta.url),
);

/** Where the OpenAPI document is served. */
export const DOCUMENTATION_PATH = "/api/documentation/json";

/** The largest body the service accepts, in bytes. nginx also caps it, earlier. */
export const MAX_BODY_BYTES = 1024 * 1024;

/** What a caller may hand `buildApp` instead of letting it read the world. */
export interface BuildAppOptions {
  /** The environment, already parsed. Read from `process.env` when absent. */
  readonly config?: AppConfig;
  /** An open connection, which `buildApp` will use and will not close. */
  readonly mongo?: MongoConnection;
  /** Quiet in the tests, pretty in development. */
  readonly logger?: boolean;
  /**
   * The AI. Handed over by a test that wants a provider of its own — the one that
   * fails if it is called at all, for instance, which is how «a product already in
   * the catalogue costs nothing» is proved.
   */
  readonly ai?: AiProvider;
  /**
   * How background work is started. Defaults to the inline runner under
   * `NODE_ENV=test` and to the deferred one everywhere else, so a test never waits
   * on a clock and production still answers `pending` at once.
   */
  readonly taskRunner?: TaskRunner;
  /**
   * The cache of step 1. Absent means the one that remembers nothing, which is what
   * every test gets and what a deployment with no `NUTREVO_REDIS_URL` gets.
   */
  readonly cache?: CacheStore;
  /**
   * The discovery chain. Handed over by a test that wants steps 3 to 6 of its own,
   * such as the one proving that a catalogued product never reaches Open Pet Food
   * Facts.
   */
  readonly productDiscovery?: ProductDiscovery;
  /**
   * The one `fetch` every outside step of the chain goes through. Under
   * `NODE_ENV=test` it defaults to a `fetch` that refuses, so no test can reach the
   * network by forgetting to inject one.
   */
  readonly fetchImpl?: typeof fetch;
  /**
   * The reader of a product page, for the panel's «start from an address». Absent
   * means the one the configuration builds, which is `null` — and the panel then says
   * so — when no model is configured. A test hands over a finto.
   */
  readonly pageExtractor?: RecipeFromPage | null;
  /**
   * The refiner of a camera reading. Absent means the one the configuration builds,
   * which is `null` — and the route then answers `ai_unavailable` — when no model is
   * configured. A test hands over a finto, or `null` to prove the quiet path.
   */
  readonly scanRefiner?: ScanRefiner | null;
  /**
   * Where a password reset link goes. Nowhere by default — there is no mailer in
   * this project yet — and a recorder in the tests, which is how the token they
   * spend reaches them without ever being written down.
   */
  readonly passwordResetDelivery?: PasswordResetDelivery;
}

/**
 * The delivery the configuration asks for, with the warning that goes with it.
 *
 * `console` prints a live reset token on the terminal, so it says so out loud at
 * every boot: a line nobody can claim not to have seen. It cannot reach production
 * at all — `parseConfig` refuses to build a configuration that pairs it with
 * `NODE_ENV=production` — so this warning is addressed to a developer, and the
 * refusal is what addresses everybody else.
 */
function passwordResetDeliveryOf(
  config: AppConfig,
  app: FastifyInstance,
): PasswordResetDelivery {
  if (config.passwordReset.delivery !== "console") {
    return noopPasswordResetDelivery();
  }

  app.log.warn(
    { linkBase: config.passwordReset.linkBase },
    "NUTREVO_PASSWORD_RESET_DELIVERY=console: password reset links are printed " +
      "on standard output, token included. This is for local development only " +
      "and is never an acceptable setting anywhere else.",
  );

  return consolePasswordResetDelivery({
    linkBase: config.passwordReset.linkBase,
  });
}

/**
 * Builds the service: validator, serializer, CORS, the OpenAPI document, the
 * plugins and the routes. It does not listen.
 */
export async function buildApp(
  overrides: BuildAppOptions = {},
): Promise<FastifyInstance> {
  const config = overrides.config ?? loadConfig();

  const app = Fastify({
    logger: overrides.logger ?? config.nodeEnv !== "test",
    bodyLimit: MAX_BODY_BYTES,
  }).withTypeProvider<ZodTypeProvider>();

  // Zod validates what comes in and serialises what goes out: a route declares its
  // schemas and gets both for free.
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Installed before anything else, so a failure while a plugin is registering also
  // comes out as problem+json.
  registerErrorHandler(app);

  app.decorate("config", config);

  await app.register(cors, {
    // The browser reaches the API through nginx, same origin. In development the Vite
    // server is on another port, so the origin of the request is reflected — and that
    // reflection is exactly what must not survive into production, where an unlisted
    // origin is simply refused. `NV_CORS_ORIGINS` names the ones that are allowed.
    // No cookie is ever sent: the session travels in the `Authorization` header.
    origin:
      config.corsOrigins.length > 0
        ? [...config.corsOrigins]
        : config.nodeEnv !== "production",
    credentials: false,
  });

  // The document is the one `contracts/` generates and commits: the service serves it
  // rather than describing itself, so there is a single description of the surface.
  await app.register(swagger, {
    mode: "static",
    specification: {
      path: OPENAPI_DOCUMENT_PATH,
      baseDir: resolve(OPENAPI_DOCUMENT_PATH, ".."),
    },
  });

  // @fastify/swagger only decorates the instance; serving the document is one route,
  // written here so nothing else in the service has to know where the file is.
  app.get(DOCUMENTATION_PATH, { schema: { hide: true } }, () => app.swagger());

  await registerMongo(app, {
    uri: config.mongoUri,
    dbName: config.mongoDbName,
    ...(overrides.mongo === undefined ? {} : { connection: overrides.mongo }),
  });

  registerAuth(app, app.repositories, {
    oauth: createOAuthProviders(config),
    allowedRedirectUris: config.oauth.redirectUris,
    // Undefined unless the deployment names it, and that is not a hole: the origin
    // is then read from the request that came through the gateway, which is the one
    // thing that is right on the Mac, on a phone and behind a real domain alike.
    publicUrl: config.oauth.publicUrl,
    delivery:
      overrides.passwordResetDelivery ?? passwordResetDeliveryOf(config, app),
  });
  registerServices(app, {
    config,
    repositories: app.repositories,
    ...(overrides.ai === undefined ? {} : { ai: overrides.ai }),
    ...(overrides.taskRunner === undefined
      ? {}
      : { taskRunner: overrides.taskRunner }),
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

  await app.register(healthRoutes);
  await app.register(capabilitiesRoutes);
  await app.register(authRoutes);
  await app.register(productRoutes);
  await app.register(lookupRoutes);
  await app.register(reviewEditRoutes);
  await app.register(productReportRoutes);
  await app.register(adminRoutes);
  await app.register(rankingRoutes);
  await app.register(scanRoutes);
  await app.register(meRoutes);
  await app.register(petRoutes);

  // The stand-in authorization page, and only where there are no real keys: in
  // `fake` mode the whole provider round has to be walkable, and that round needs a
  // page to come back from. It is not an operation of the contract.
  if (config.oauth.mode === "fake") {
    await app.register(fakeOAuthRoutes);
  }

  // Not `ready()`: a caller may still add to the instance, and `listen` and `inject`
  // both ready it on their own.
  return app;
}

/** Where `npm run dev` reads the environment from. */
const ENV_FILE_PATH = fileURLToPath(
  new URL("../../infra/.env", import.meta.url),
);

/**
 * Dies with a sentence a human can act on.
 *
 * `dev` is launched from Nx Console as often as from a shell, and a task panel is
 * the worst place to meet a raw driver stack trace: the three things that actually
 * go wrong — no `infra/.env`, Mongo down, no application user — are named here, with
 * the command that fixes each. Never the credentials: the uri is redacted first.
 */
function die(lines: readonly string[]): never {
  for (const line of lines) process.stderr.write(`nutrevo-backend: ${line}\n`);
  process.exit(1);
}

/** Starts the service, or dies saying why. */
async function main(): Promise<void> {
  let config: AppConfig;
  try {
    config = loadConfig();
  } catch (error) {
    // A bad configuration kills the boot here, with one readable sentence, instead of
    // surfacing halfway through the first request.
    const message =
      error instanceof ConfigError
        ? error.message
        : "The environment could not be read";
    die(
      existsSync(ENV_FILE_PATH)
        ? [message]
        : [
            message,
            "infra/.env does not exist: run `tools/stack up` to create it (random secrets, mode 600).",
          ],
    );
  }

  const app = await buildApp({ config }).catch((error: unknown) =>
    // Mongo is the one dependency `dev` cannot start by itself, and the driver's own
    // failure ("server selection timed out") names neither the database nor the fix.
    die([
      `Mongo did not answer at ${redactMongoUri(config.mongoUri)} (database ${config.mongoDbName}).`,
      "Check it with `tools/stack status`; the shared container casita-mongodb must be running.",
      "If the user nutrevo_app does not exist yet, run `tools/stack mongo-init` (it asks for the root password at the terminal).",
      `Driver said: ${error instanceof Error ? error.message : String(error)}`,
    ]),
  );
  app.log.info(redactConfig(config), "configuration");

  const close = async (): Promise<void> => {
    await app.close();
    process.exit(0);
  };
  process.once("SIGINT", () => void close());
  process.once("SIGTERM", () => void close());

  await app.listen({ host: config.host, port: config.port });
}

/** Listening belongs to the process, so it only happens when this file is run. */
const entryPoint = process.argv[1];
if (
  entryPoint !== undefined &&
  pathToFileURL(resolve(entryPoint)).href === import.meta.url
) {
  await main();
}

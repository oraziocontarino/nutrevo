/**
 * What `buildApp` adds to Fastify.
 *
 * Declaration merging only: no runtime code lives here. Every decorator the plugins
 * install is declared once, so a route that reads `app.repositories` or
 * `request.user` is typed instead of guessed.
 */
import type { Db } from "mongodb";
import type { SessionUser } from "@nutrevo/contracts";
import type { AppConfig } from "./config.js";
import type { MongoConnection } from "./plugins/mongo.js";
import type { Repositories } from "./repositories/index.js";
import type { AuthService } from "./services/authService.js";
import type { AiProvider } from "./services/ai/index.js";
import type { CacheStore } from "./services/cache/index.js";
import type { ProductDiscovery } from "./services/discovery/index.js";
import type { DiscoveryService } from "./services/discoveryService.js";
import type { LookupService } from "./services/lookupService.js";
import type { MeService } from "./services/meService.js";
import type { Capabilities } from "@nutrevo/contracts";
import type { ProductAdminService } from "./services/productAdminService.js";
import type { ScanService } from "./services/scanService.js";
import type { ProductReportService } from "./services/productReportService.js";
import type { ReviewEditService } from "./services/reviewEditService.js";
import type { UsageReader } from "./services/usageService.js";
import type { TaskRunner } from "./services/taskRunner.js";

declare module "fastify" {
  interface FastifyInstance {
    /** The environment, read once at boot. */
    readonly config: AppConfig;
    /** The open connection, and whether this process owns it. */
    readonly mongo: MongoConnection;
    /** The database. Reached only from the repositories. */
    readonly db: Db;
    /** The only way the service speaks to Mongo. */
    readonly repositories: Repositories;
    /** Signing in, renewing, resolving a token. */
    readonly auth: AuthService;
    /** The AI, behind its interface. Already writing to `nv_ai_calls`. */
    readonly ai: AiProvider;
    /** How the search behind a `pending` lookup is started. */
    readonly taskRunner: TaskRunner;
    /** Step 1 of the chain. Knows products, never people; failing it is a miss. */
    readonly cache: CacheStore;
    /** Steps 1 and 3 to 6: the cache, the open databases, the search, the memory. */
    readonly productDiscovery: ProductDiscovery;
    /** Catalogue first, AI second: the orchestration of a search. */
    readonly lookups: LookupService;
    /** Proposals to change an evaluation, and the administrator's decisions. */
    readonly reviewEdits: ReviewEditService;
    /** Reports on a product, and the administrator's queue of them. */
    readonly productReports: ProductReportService;
    /** Withdrawing and correcting a product, with the trace both leave. */
    readonly productAdmin: ProductAdminService;
    /** The one paid call of the scanning screen. */
    readonly scan: ScanService;
    /** What this installation can do. Booleans, built once at boot. */
    readonly capabilities: Capabilities;
    /** Alternatives and rankings: two reads that sort and do not judge. */
    readonly discovery: DiscoveryService;
    /** Favourites, history and dietary preferences of the signed in user. */
    readonly me: MeService;
    /** What the outside services cost us this month: the admin panel's counter. */
    readonly usage: UsageReader;
  }

  /**
   * What a route asks of its caller, read by the one `onRequest` hook of
   * `plugins/auth.ts`. A route that declares nothing is open.
   *
   * It is a marker and not a hook on purpose: `onRequest` runs before schema
   * validation and `preHandler` runs after it, so a guard listed by each route is
   * a guard that can be listed in the wrong phase — which is exactly what made
   * anonymous calls to the panel answer `422` instead of `401`.
   */
  interface FastifyContextConfig {
    readonly auth?: "user" | "admin";
  }

  interface FastifyRequest {
    /** The user behind the token, once the `onRequest` guard has run. */
    user?: SessionUser;
    /**
     * The session the token belongs to, set by the same hook.
     *
     * Read by `changePassword`, which revokes every session of the user but this
     * one: without it the person would be thrown out of the screen they just typed
     * their new password into.
     */
    sessionId?: string;
  }
}

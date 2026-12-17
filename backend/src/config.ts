/**
 * The environment, read once, validated with Zod and handed out typed.
 *
 * Nothing else in the service reads `process.env`: a value that is missing or
 * malformed must stop the boot with a clear sentence, not surface halfway through the
 * first request.
 *
 * The names are the `NV_*` ones of `infra/.env`, which `npm run dev` loads with
 * `--env-file-if-exists`. A container passes the same values under `NUTREVO_*` names,
 * so each one is accepted as an alias: the `NUTREVO_*` form wins when both are set,
 * because it is the one a container sets on purpose.
 *
 * Mongo, as the machine runs it: one container (`casita-mongodb`) on
 * `127.0.0.1:27017`, replica set `rs0`, one database per project (`db_nutrevo`), one
 * application user with `readWrite` and `dbAdmin` on that database alone. There is no
 * test database: the unit tests run on `mongodb-memory-server`. The password lives in
 * `infra/.env` only, which git ignores, and never reaches a log or a report.
 */
import { z } from "zod";

/**
 * How the AI is reached.
 *
 * `none` is the default, and it is the only honest answer when no licence has been
 * bought: a search finds nothing, the lookup ends `not_found`, and nobody is shown a
 * product that does not exist. `fake` answers from a small local catalogue and is
 * what development and the tests run on — deterministic, free, and never pointed at
 * a real person. `http` is the real provider, and it needs a key.
 *
 * The default is `none` rather than `fake` on purpose: if somebody boots the service
 * without configuration, the worst that happens is that nothing is found, not that
 * invented products are served as real ones.
 */
export const AI_PROVIDERS = ["none", "fake", "http"] as const;

/**
 * How the web is searched at step 5 of the discovery chain.
 *
 * `none` is the default, and it means **the step does not happen** — silently. A
 * search nobody configured is not an error to show somebody who scanned a box: the
 * chain goes to step 6 and the lookup ends `not_found`, which is the truth.
 * `duckduckgo` needs no key and is scraped from their no-JavaScript page, so it may
 * change shape or rate limit; `exa` needs a key, is the search Cerebras documents an
 * integration with, and returns the text of the pages in the same call.
 */
export const SEARCH_PROVIDERS = ["none", "duckduckgo", "exa"] as const;

/**
 * How a barcode becomes a brand and a name at step 4.
 *
 * `none` is the default and the step is skipped: step 5 then searches the bare number,
 * which is a worse search and still a search. `upcitemdb` is the free tier of
 * UPCitemdb — no key, about a hundred calls a day per address. The directories that
 * cover more are excluded for their licence and not for their price; the reason is in
 * `services/discovery/barcodeDirectory.ts`.
 */
export const BARCODE_DIRECTORIES = ["none", "upcitemdb"] as const;

/**
 * How the identity providers are reached.
 *
 * `fake` is the default, and it is the same bargain the AI makes: without keys the
 * project still works end to end, deterministically and without spending anything.
 * `real` uses Google and Apple, and offers only the ones whose keys are actually
 * there. `none` offers nothing, which is what `getAuthProviders` answers with an
 * empty list — and an interface that shows no button that cannot work.
 */
export const OAUTH_MODES = ["fake", "real", "none"] as const;

/** How long an authorization in flight lives, in minutes. Short on purpose. */
export const OAUTH_STATE_TTL_MINUTES = 10;

/**
 * How a password reset link reaches whoever asked for it.
 *
 * `none` is the default and drops it: there is no mailer in this project yet, and a
 * link that goes nowhere is at least honest. `console` prints it on the terminal of
 * the backend, which makes the round walkable by a person on a development machine —
 * and which `parseConfig` refuses outright under `NODE_ENV=production`, because it
 * means writing a live credential to standard output.
 */
export const PASSWORD_RESET_DELIVERIES = ["none", "console"] as const;

/** Where the `console` delivery points its link when nothing says otherwise. */
export const DEFAULT_PASSWORD_RESET_URL =
  "https://localhost:8445/auth/password/reset";

/** How long a password reset link is good for, in minutes. */
export const DEFAULT_PASSWORD_RESET_TTL_MINUTES = 60;

/** Where the service listens when the environment does not say. */
export const DEFAULT_PORT = 3002;

/** The interface it binds to when the environment does not say. */
export const DEFAULT_HOST = "127.0.0.1";

/**
 * How many lookups one user may start inside the window.
 *
 * `createLookup` is the only operation with a marginal cost: every one of them may
 * reach the AI, and the AI is paid per call. Without a ceiling the bill belongs to
 * whoever finds the endpoint.
 */
export const DEFAULT_LOOKUP_RATE_LIMIT = 20;

/** The window that limit is counted over, in minutes. */
export const DEFAULT_LOOKUP_RATE_WINDOW_MINUTES = 60;

/** How long a lookup lives before the TTL index drops it, in minutes. */
export const DEFAULT_LOOKUP_TTL_MINUTES = 60;

/**
 * The one database of this project. The convention of the machine is `db_<project>`,
 * one database per project, and no separate test database: the unit tests run on
 * `mongodb-memory-server`.
 */
export const DEFAULT_APP_DB = "db_nutrevo";

/**
 * The Mongo of the machine (`casita-mongodb`), as it is reached from the host.
 * From a container of another Docker stack the host is `host.docker.internal:27017`.
 */
export const DEFAULT_MONGO_HOST = "127.0.0.1:27017";

/** An environment variable, with the empty string read as «not set». */
function optionalText() {
  return z
    .string()
    .trim()
    .optional()
    .transform((value) =>
      value === undefined || value === "" ? undefined : value,
    );
}

/** A whole number arriving as text, at least 1. */
function optionalCount(label: string) {
  return optionalText()
    .superRefine((value, context) => {
      if (value === undefined) {
        return;
      }

      const count = Number(value);
      if (!Number.isInteger(count) || count < 1) {
        context.addIssue({
          code: "custom",
          message: `${label} must be a whole number of at least 1`,
        });
      }
    })
    .transform((value) => (value === undefined ? undefined : Number(value)));
}

/** An amount of dollars arriving as text: a number above zero, with a dot for decimals. */
function optionalAmount(label: string) {
  return optionalText()
    .superRefine((value, context) => {
      if (value === undefined) {
        return;
      }

      const amount = Number(value);
      if (
        !/^\d+(\.\d+)?$/.test(value) ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        context.addIssue({
          code: "custom",
          message: `${label} must be an amount in dollars above zero, such as 10 or 0.007`,
        });
      }
    })
    .transform((value) => (value === undefined ? undefined : Number(value)));
}

/** A port number arriving as text. */
function optionalPort(label: string) {
  return optionalText()
    .superRefine((value, context) => {
      if (value === undefined) {
        return;
      }

      const port = Number(value);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        context.addIssue({
          code: "custom",
          message: `${label} must be a whole number between 1 and 65535`,
        });
      }
    })
    .transform((value) => (value === undefined ? undefined : Number(value)));
}

/**
 * The raw environment, as the service accepts it.
 *
 * Everything is optional here and the real requirements are checked afterwards, on the
 * assembled configuration: that way a missing Mongo password is reported as «the Mongo
 * connection is not configured», not as four separate field errors.
 */
const EnvSchema = z.object({
  NODE_ENV: optionalText().pipe(
    z.enum(["development", "test", "production"]).optional(),
  ),

  NUTREVO_HOST: optionalText(),
  NUTREVO_PORT: optionalPort("NUTREVO_PORT"),
  NV_BACKEND_PORT: optionalPort("NV_BACKEND_PORT"),

  NUTREVO_MONGO_URI: optionalText(),
  NV_MONGO_HOST: optionalText(),
  NV_APP_USER: optionalText(),
  NV_APP_PASSWORD: optionalText(),
  NV_APP_DB: optionalText(),
  NUTREVO_APP_DB: optionalText(),

  NV_SESSION_SECRET: optionalText(),
  NUTREVO_SESSION_SECRET: optionalText(),

  NUTREVO_AI_PROVIDER: optionalText().pipe(z.enum(AI_PROVIDERS).optional()),
  NUTREVO_AI_BASE_URL: optionalText(),
  NUTREVO_AI_MODEL: optionalText(),
  NUTREVO_AI_API_KEY: optionalText(),
  NUTREVO_AI_MONTHLY_BUDGET_USD: optionalAmount(
    "NUTREVO_AI_MONTHLY_BUDGET_USD",
  ),

  NUTREVO_SEARCH_PROVIDER: optionalText().pipe(
    z.enum(SEARCH_PROVIDERS).optional(),
  ),
  NUTREVO_SEARCH_API_KEY: optionalText(),
  NUTREVO_SEARCH_MONTHLY_BUDGET_USD: optionalAmount(
    "NUTREVO_SEARCH_MONTHLY_BUDGET_USD",
  ),
  NUTREVO_SEARCH_COST_PER_REQUEST_USD: optionalAmount(
    "NUTREVO_SEARCH_COST_PER_REQUEST_USD",
  ),
  NUTREVO_BARCODE_DIRECTORY: optionalText().pipe(
    z.enum(BARCODE_DIRECTORIES).optional(),
  ),

  NUTREVO_REDIS_URL: optionalText(),

  NUTREVO_PASSWORD_RESET_DELIVERY: optionalText().pipe(
    z.enum(PASSWORD_RESET_DELIVERIES).optional(),
  ),
  NUTREVO_PASSWORD_RESET_URL: optionalText(),

  NUTREVO_OAUTH_PROVIDER: optionalText().pipe(z.enum(OAUTH_MODES).optional()),
  NUTREVO_PUBLIC_URL: optionalText(),
  NV_OAUTH_REDIRECT_URIS: optionalText(),
  NUTREVO_OAUTH_REDIRECT_URIS: optionalText(),
  NUTREVO_GOOGLE_CLIENT_ID: optionalText(),
  NUTREVO_GOOGLE_CLIENT_SECRET: optionalText(),
  NUTREVO_APPLE_CLIENT_ID: optionalText(),
  NUTREVO_APPLE_TEAM_ID: optionalText(),
  NUTREVO_APPLE_KEY_ID: optionalText(),
  NUTREVO_APPLE_PRIVATE_KEY: optionalText(),

  NV_CORS_ORIGINS: optionalText(),
  NUTREVO_CORS_ORIGINS: optionalText(),

  NV_LOOKUP_RATE_LIMIT: optionalCount("NV_LOOKUP_RATE_LIMIT"),
  NUTREVO_LOOKUP_RATE_LIMIT: optionalCount("NUTREVO_LOOKUP_RATE_LIMIT"),
  NUTREVO_LOOKUP_RATE_WINDOW_MINUTES: optionalCount(
    "NUTREVO_LOOKUP_RATE_WINDOW_MINUTES",
  ),
  NUTREVO_LOOKUP_TTL_MINUTES: optionalCount("NUTREVO_LOOKUP_TTL_MINUTES"),
});

/**
 * The origins the browser may call the API from.
 *
 * A comma separated list, empty entries dropped. An empty list means «the environment
 * said nothing», and the service falls back on the rule below.
 */
export function parseCorsOrigins(value: string | undefined): string[] {
  return commaSeparated(value);
}

/** A comma separated list from the environment, empty entries dropped. */
function commaSeparated(value: string | undefined): string[] {
  return value === undefined
    ? []
    : value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry !== "");
}

/** How the AI provider is configured. */
export interface AiConfig {
  readonly provider: (typeof AI_PROVIDERS)[number];
  readonly baseUrl: string | undefined;
  readonly model: string | undefined;
  /** Never logged, never echoed, never part of a problem detail. */
  readonly apiKey: string | undefined;
  /**
   * What we allow ourselves to spend on the model in a calendar month, in dollars.
   * Off by default: the panel then shows the spend and invents no percentage.
   */
  readonly monthlyBudgetUsd: number | undefined;
}

/** How the web search of step 5 is configured. */
export interface SearchConfig {
  readonly provider: (typeof SEARCH_PROVIDERS)[number];
  /** Only `exa` needs one. Never logged, never echoed, never part of a problem. */
  readonly apiKey: string | undefined;
  /** The credit the provider gives us each month, in dollars. Off by default. */
  readonly monthlyBudgetUsd: number | undefined;
  /**
   * What one search costs us, in dollars. **Ours, not the provider's**: Exa does not
   * declare a cost in its answer, so the ledger multiplies by this tariff and keeps
   * the result apart from the costs a provider declared. Unset means «unknown».
   */
  readonly costPerRequestUsd: number | undefined;
}

/** The keys of Google, when there are any. */
export interface GoogleOAuthConfig {
  readonly clientId: string;
  /** Never logged, never echoed, never part of a problem detail. */
  readonly clientSecret: string;
}

/**
 * The keys of Apple, when there are any.
 *
 * Four values and not two because Apple does not hand out a client secret at all:
 * see `services/oauth/appleOAuthProvider.ts`, which builds one for every exchange.
 */
export interface AppleOAuthConfig {
  /** The Services ID, which plays the part of the client id. */
  readonly clientId: string;
  readonly teamId: string;
  readonly keyId: string;
  /** The contents of the `.p8` file. A secret: never logged, never echoed. */
  readonly privateKey: string;
}

/** How a reset link is delivered, and where it points. */
export interface PasswordResetConfig {
  readonly delivery: (typeof PASSWORD_RESET_DELIVERIES)[number];
  /** The page of the web app that spends the token. Only `console` reads it. */
  readonly linkBase: string;
}

/** How the identity providers are configured. */
export interface OAuthConfig {
  readonly mode: (typeof OAUTH_MODES)[number];
  /**
   * The public origin of this deployment (`https://nutrevo.example:8445`), when it
   * is known in advance.
   *
   * **Undefined is a normal state and not a fallback to the listening socket.** The
   * address the process is bound to — `0.0.0.0:3002` behind nginx — is not an
   * address any browser can follow, and building an authorization URL on it is what
   * made «sign in with Google» do nothing on every device but the Mac. When this is
   * unset the origin is read from the request that came through the gateway; see
   * `services/publicOrigin.ts`. Set it wherever the address is known: a configured
   * value depends on no header at all.
   */
  readonly publicUrl: string | undefined;
  /**
   * The redirects the server accepts. **Empty means «any», and that is only safe
   * where the deployment is not public**: a redirect the server does not check is a
   * way of sending somebody else's authorization code to a page of one's choosing.
   * `NV_OAUTH_REDIRECT_URIS` names them, comma separated.
   */
  readonly redirectUris: readonly string[];
  readonly google: GoogleOAuthConfig | undefined;
  readonly apple: AppleOAuthConfig | undefined;
}

/** What a lookup costs, and how often one user may pay it. */
export interface LookupConfig {
  /** How many lookups one user may start inside `rateWindowMinutes`. */
  readonly rateLimit: number;
  /** The window the limit is counted over, in minutes. */
  readonly rateWindowMinutes: number;
  /** How long a lookup lives before it answers `lookup_expired`, in minutes. */
  readonly ttlMinutes: number;
}

/** Everything the service needs to know about the machine it runs on. */
export interface AppConfig {
  readonly nodeEnv: "development" | "test" | "production";
  readonly host: string;
  readonly port: number;
  /** The whole connection string. Holds the password: never log it as it is. */
  readonly mongoUri: string;
  readonly mongoDbName: string;
  /** Present for the cookie signing the infrastructure provisions; unused by opaque tokens. */
  readonly sessionSecret: string | undefined;
  readonly ai: AiConfig;
  /** How the web is searched at step 5 of the discovery chain. */
  readonly search: SearchConfig;
  /** How a barcode becomes a name at step 4. */
  readonly barcodeDirectory: (typeof BARCODE_DIRECTORIES)[number];
  /**
   * Where the cache of step 1 lives, when there is one.
   *
   * **Undefined is a normal state.** No URL means no cache, every read is a miss, and
   * everything works — a cache that can refuse a boot or fail a request is not a
   * cache. It may hold a password, so it is never logged as it is.
   */
  readonly redisUrl: string | undefined;
  /**
   * The origins CORS accepts. Empty means the environment said nothing, and the
   * service reflects the caller only outside production — see `buildApp`.
   */
  readonly corsOrigins: readonly string[];
  readonly lookups: LookupConfig;
  readonly oauth: OAuthConfig;
  readonly passwordReset: PasswordResetConfig;
}

/** A configuration that cannot be used, said in one sentence. */
export class ConfigError extends Error {
  public override readonly name = "ConfigError";

  constructor(message: string) {
    super(message);
  }
}

/** The connection string built from the parts of `infra/.env`. */
function mongoUriFromParts(env: z.infer<typeof EnvSchema>): string {
  const user = env.NV_APP_USER;
  const password = env.NV_APP_PASSWORD;
  const database = env.NUTREVO_APP_DB ?? env.NV_APP_DB ?? DEFAULT_APP_DB;

  if (user === undefined || password === undefined) {
    throw new ConfigError(
      "Mongo is not configured: set NUTREVO_MONGO_URI, or NV_APP_USER and " +
        "NV_APP_PASSWORD (plus NV_MONGO_HOST and NV_APP_DB) in infra/.env.",
    );
  }

  const host = env.NV_MONGO_HOST ?? DEFAULT_MONGO_HOST;
  const credentials = `${encodeURIComponent(user)}:${encodeURIComponent(password)}`;

  // `directConnection=true` is not optional, and it costs an hour to whoever meets it
  // without knowing: the replica set announces its members under the internal name
  // `mongo:27017`, which does not resolve from the host. Without this parameter the
  // driver discovers the node, tries to reach it under that name, and the connection
  // dies with a server selection error that looks like something else entirely.
  // `authSource` is the application database, which is where the user was created.
  return (
    `mongodb://${credentials}@${host}/${encodeURIComponent(database)}` +
    `?directConnection=true&authSource=${encodeURIComponent(database)}`
  );
}

/**
 * How the identity providers are configured, from what the environment says.
 *
 * A provider is **configured or absent**, never half configured: Google needs both of
 * its values, Apple all four. A missing key is not an error that stops the boot — it
 * simply means that provider is not offered, and `getAuthProviders` will not name it.
 */
function oauthConfigOf(env: z.infer<typeof EnvSchema>): OAuthConfig {
  const mode = env.NUTREVO_OAUTH_PROVIDER ?? "fake";

  const googleId = env.NUTREVO_GOOGLE_CLIENT_ID;
  const googleSecret = env.NUTREVO_GOOGLE_CLIENT_SECRET;
  const google =
    mode === "real" && googleId !== undefined && googleSecret !== undefined
      ? { clientId: googleId, clientSecret: googleSecret }
      : undefined;

  const appleId = env.NUTREVO_APPLE_CLIENT_ID;
  const appleTeam = env.NUTREVO_APPLE_TEAM_ID;
  const appleKeyId = env.NUTREVO_APPLE_KEY_ID;
  const applePrivateKey = env.NUTREVO_APPLE_PRIVATE_KEY;
  const apple =
    mode === "real" &&
    appleId !== undefined &&
    appleTeam !== undefined &&
    appleKeyId !== undefined &&
    applePrivateKey !== undefined
      ? {
          clientId: appleId,
          teamId: appleTeam,
          keyId: appleKeyId,
          // A `.p8` survives an environment variable only with its newlines escaped,
          // which is how every deployment system carries one.
          privateKey: applePrivateKey.replace(/\\n/g, "\n"),
        }
      : undefined;

  return {
    mode,
    publicUrl: env.NUTREVO_PUBLIC_URL?.replace(/\/+$/, ""),
    redirectUris: commaSeparated(
      env.NUTREVO_OAUTH_REDIRECT_URIS ?? env.NV_OAUTH_REDIRECT_URIS,
    ),
    google,
    apple,
  };
}

/** The database name, whether the URI was given whole or built from the parts. */
function mongoDbNameOf(env: z.infer<typeof EnvSchema>): string {
  return env.NUTREVO_APP_DB ?? env.NV_APP_DB ?? DEFAULT_APP_DB;
}

/**
 * The configuration of one environment.
 *
 * Throws a `ConfigError` whose message is enough to fix the problem, and which never
 * repeats a value that could be a secret.
 */
export function parseConfig(source: NodeJS.ProcessEnv): AppConfig {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new ConfigError(`The environment is not usable — ${details}`);
  }

  const env = parsed.data;
  const mongoUri = env.NUTREVO_MONGO_URI ?? mongoUriFromParts(env);

  if (
    !mongoUri.startsWith("mongodb://") &&
    !mongoUri.startsWith("mongodb+srv://")
  ) {
    throw new ConfigError(
      "NUTREVO_MONGO_URI must start with mongodb:// or mongodb+srv://",
    );
  }

  const nodeEnv = env.NODE_ENV ?? "development";
  const oauth = oauthConfigOf(env);

  const passwordReset: PasswordResetConfig = {
    delivery: env.NUTREVO_PASSWORD_RESET_DELIVERY ?? "none",
    linkBase: env.NUTREVO_PASSWORD_RESET_URL ?? DEFAULT_PASSWORD_RESET_URL,
  };

  // A refusal, not a warning. `console` writes a live reset token to standard
  // output: it is what makes the round walkable on a laptop, and it is exactly what
  // must never be switched on by accident on a machine other people can reach. A
  // protection that can be left on in production by forgetting about it protects
  // nothing, so this one stops the boot instead.
  if (nodeEnv === "production" && passwordReset.delivery === "console") {
    throw new ConfigError(
      "NUTREVO_PASSWORD_RESET_DELIVERY=console writes password reset links to " +
        "standard output and is for development only. Under NODE_ENV=production " +
        "set it to `none`, or wire a real mailer.",
    );
  }

  const ai: AiConfig = {
    provider: env.NUTREVO_AI_PROVIDER ?? "none",
    baseUrl: env.NUTREVO_AI_BASE_URL,
    model: env.NUTREVO_AI_MODEL,
    apiKey: env.NUTREVO_AI_API_KEY,
    monthlyBudgetUsd: env.NUTREVO_AI_MONTHLY_BUDGET_USD,
  };

  if (ai.provider === "http" && ai.apiKey === undefined) {
    throw new ConfigError(
      "NUTREVO_AI_PROVIDER=http needs NUTREVO_AI_API_KEY. Without a key leave it on " +
        "`none`, or on `fake` for development.",
    );
  }

  const search: SearchConfig = {
    provider: env.NUTREVO_SEARCH_PROVIDER ?? "none",
    apiKey: env.NUTREVO_SEARCH_API_KEY,
    monthlyBudgetUsd: env.NUTREVO_SEARCH_MONTHLY_BUDGET_USD,
    costPerRequestUsd: env.NUTREVO_SEARCH_COST_PER_REQUEST_USD,
  };

  // Refused rather than quietly downgraded: somebody who wrote `exa` meant to switch
  // step 5 on, and starting with it silently off is how a deployment ends up thinking
  // it searches the web when it does not. `duckduckgo` needs nothing.
  if (search.provider === "exa" && search.apiKey === undefined) {
    throw new ConfigError(
      "NUTREVO_SEARCH_PROVIDER=exa needs NUTREVO_SEARCH_API_KEY. Without a key use " +
        "`duckduckgo`, which needs none, or leave it on `none`.",
    );
  }

  return {
    search,
    barcodeDirectory: env.NUTREVO_BARCODE_DIRECTORY ?? "none",
    redisUrl: env.NUTREVO_REDIS_URL,
    nodeEnv,
    host: env.NUTREVO_HOST ?? DEFAULT_HOST,
    port: env.NUTREVO_PORT ?? env.NV_BACKEND_PORT ?? DEFAULT_PORT,
    mongoUri,
    mongoDbName: mongoDbNameOf(env),
    sessionSecret: env.NUTREVO_SESSION_SECRET ?? env.NV_SESSION_SECRET,
    ai,
    corsOrigins: parseCorsOrigins(
      env.NUTREVO_CORS_ORIGINS ?? env.NV_CORS_ORIGINS,
    ),
    oauth,
    passwordReset,
    lookups: {
      rateLimit:
        env.NUTREVO_LOOKUP_RATE_LIMIT ??
        env.NV_LOOKUP_RATE_LIMIT ??
        DEFAULT_LOOKUP_RATE_LIMIT,
      rateWindowMinutes:
        env.NUTREVO_LOOKUP_RATE_WINDOW_MINUTES ??
        DEFAULT_LOOKUP_RATE_WINDOW_MINUTES,
      ttlMinutes: env.NUTREVO_LOOKUP_TTL_MINUTES ?? DEFAULT_LOOKUP_TTL_MINUTES,
    },
  };
}

/**
 * The configuration as it is safe to print: whatever could be a secret is replaced by
 * a marker, so an operator can read the boot log without leaking anything.
 */
export function redactConfig(config: AppConfig): Record<string, unknown> {
  const hidden = (value: string | undefined): string =>
    value === undefined ? "unset" : "set";

  return {
    nodeEnv: config.nodeEnv,
    host: config.host,
    port: config.port,
    mongoDbName: config.mongoDbName,
    mongoUri: redactMongoUri(config.mongoUri),
    sessionSecret: hidden(config.sessionSecret),
    ai: {
      provider: config.ai.provider,
      baseUrl: config.ai.baseUrl ?? "unset",
      model: config.ai.model ?? "unset",
      apiKey: hidden(config.ai.apiKey),
      monthlyBudgetUsd: config.ai.monthlyBudgetUsd ?? "unset",
    },
    search: {
      provider: config.search.provider,
      apiKey: hidden(config.search.apiKey),
      monthlyBudgetUsd: config.search.monthlyBudgetUsd ?? "unset",
      costPerRequestUsd: config.search.costPerRequestUsd ?? "unset",
    },
    barcodeDirectory: config.barcodeDirectory,
    // Only whether there is one. The URL may carry a password.
    redis: hidden(config.redisUrl),
    corsOrigins:
      config.corsOrigins.length === 0 ? "unset" : [...config.corsOrigins],
    lookups: config.lookups,
    passwordReset: config.passwordReset,
    oauth: {
      mode: config.oauth.mode,
      publicUrl: config.oauth.publicUrl ?? "from the request origin",
      redirectUris:
        config.oauth.redirectUris.length === 0
          ? "any (not for production)"
          : [...config.oauth.redirectUris],
      // Only whether the keys are there. Never a client id, never a key: an id is
      // not much of a secret, and a boot log is not the place to find out.
      google: hidden(config.oauth.google === undefined ? undefined : "yes"),
      apple: hidden(config.oauth.apple === undefined ? undefined : "yes"),
    },
  };
}

/** A connection string with the credentials taken out. */
export function redactMongoUri(uri: string): string {
  return uri.replace(/\/\/[^@/]*@/, "//***:***@");
}

/** The configuration of this process, read once and kept. */
let cached: AppConfig | undefined;

/** The configuration of this process. */
export function loadConfig(): AppConfig {
  cached ??= parseConfig(process.env);
  return cached;
}

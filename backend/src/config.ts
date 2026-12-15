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

/** How the AI is reached. Without a key the fake provider answers, and that is fine. */
export const AI_PROVIDERS = ["fake", "http"] as const;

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
  return value === undefined
    ? []
    : value
        .split(",")
        .map((origin) => origin.trim())
        .filter((origin) => origin !== "");
}

/** How the AI provider is configured. */
export interface AiConfig {
  readonly provider: (typeof AI_PROVIDERS)[number];
  readonly baseUrl: string | undefined;
  readonly model: string | undefined;
  /** Never logged, never echoed, never part of a problem detail. */
  readonly apiKey: string | undefined;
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
  /**
   * The origins CORS accepts. Empty means the environment said nothing, and the
   * service reflects the caller only outside production — see `buildApp`.
   */
  readonly corsOrigins: readonly string[];
  readonly lookups: LookupConfig;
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

  const ai: AiConfig = {
    provider: env.NUTREVO_AI_PROVIDER ?? "fake",
    baseUrl: env.NUTREVO_AI_BASE_URL,
    model: env.NUTREVO_AI_MODEL,
    apiKey: env.NUTREVO_AI_API_KEY,
  };

  if (ai.provider === "http" && ai.apiKey === undefined) {
    throw new ConfigError(
      "NUTREVO_AI_PROVIDER=http needs NUTREVO_AI_API_KEY. Without a key leave it on `fake`.",
    );
  }

  return {
    nodeEnv: env.NODE_ENV ?? "development",
    host: env.NUTREVO_HOST ?? DEFAULT_HOST,
    port: env.NUTREVO_PORT ?? env.NV_BACKEND_PORT ?? DEFAULT_PORT,
    mongoUri,
    mongoDbName: mongoDbNameOf(env),
    sessionSecret: env.NUTREVO_SESSION_SECRET ?? env.NV_SESSION_SECRET,
    ai,
    corsOrigins: parseCorsOrigins(
      env.NUTREVO_CORS_ORIGINS ?? env.NV_CORS_ORIGINS,
    ),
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
    },
    corsOrigins:
      config.corsOrigins.length === 0 ? "unset" : [...config.corsOrigins],
    lookups: config.lookups,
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

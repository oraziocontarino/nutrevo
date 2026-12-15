/**
 * The shape of a fake answer, and the few types built around it.
 *
 * `MockType` is the contract of the whole system: it is written here exactly as the
 * `nutrevo-mocks` skill documents it, and the names of its fields never change.
 * What the installer needs on top of it — the schema a body is checked against — is
 * added by `SchemaAwareMock`, so `MockType` itself stays untouched.
 *
 * Mocks live only under `e2e/`: production code does not know they exist.
 */
import { type Problem } from "@nutrevo/contracts";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/**
 * One fake answer.
 *
 * `status` and `buildResponseBody` are async and are called **on every request**,
 * never once at registration: that is how a mock answers differently the second time
 * (a counter in the closure), or fails exactly once. The lookup lives on this: first
 * reading `pending`, second one `candidates`.
 */
export type MockType<T> = {
  /** Default 0. The highest wins; at equal priority the one registered last wins. */
  priority?: number;
  /** Absent means any method. */
  method?: HttpMethod;
  /** Written from `/api`, matched against path + query. See `matchUrl.ts`. */
  matchUrl: string;
  /** Default 200. */
  status?: () => Promise<number>;
  /** Milliseconds to wait before answering. Default 0. */
  delay?: number;
  /** Merged over the default `content-type`. */
  headers?: Record<string, string>;
  buildResponseBody: () => Promise<T>;
};

/**
 * The body every error of this API takes: RFC 9457, served as
 * `application/problem+json`. It is the real `Problem` of `@nutrevo/contracts`,
 * because the error middleware and its whitelist read `status` and `code` from it.
 */
export type ApiErrorBody = Problem;

/**
 * The slice of a Zod schema the installer uses. Typed structurally on purpose: any
 * Zod schema satisfies it, and `e2e/` does not depend on a particular version of Zod.
 */
export type ResponseSchema<T> = {
  safeParse: (value: unknown) => {
    success: boolean;
    data?: T;
    error?: unknown;
  };
};

/**
 * A mock that also declares the schema its body must satisfy. `installMocks` checks
 * every body it builds against it: it is the safety net against a mock that answers a
 * shape the backend would never produce.
 */
export type SchemaAwareMock<T> = MockType<T> & {
  responseSchema?: ResponseSchema<T>;
};

/** Any mock, whatever body it builds: what a scenario is a list of. */
export type AnyMock = SchemaAwareMock<unknown>;

/**
 * The three priorities the skill fixes, so a number is never written by hand.
 *
 * `BASE` is what a scenario registers, `TEST` what a single test adds on top,
 * `CATCH_ALL` the blanket a scenario like `serverDownScenario` needs.
 */
export const PRIORITY = {
  BASE: 0,
  TEST: 10,
  CATCH_ALL: 100,
} as const;

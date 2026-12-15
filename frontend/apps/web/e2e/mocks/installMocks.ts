/**
 * Installs a list of mocks on a Playwright page: from then on every `/api` call is
 * answered here and nothing leaves the browser.
 *
 * One single `page.route` is registered, whatever the number of mocks: the handler
 * resolves the right mock on every request, so a scenario stays cheap and the order
 * the mocks were registered in keeps its meaning.
 *
 * A request no mock matches **fails the test**: the page is answered a real `Problem`
 * so that it does not hang, the call is recorded, and `assertEveryRequestMatched()` —
 * which the `mock` fixture of `e2e/tests/fixtures.ts` calls after every single test —
 * throws with the method and the URL. A call nobody foresaw is a defect, not a case
 * to let pass.
 *
 * The deciding is in `createMockHandler`, which knows nothing of Playwright beyond
 * `RouteLike`: that is what its unit test drives, without a browser.
 */
import { type Page } from "@playwright/test";
import { aProblem } from "./factories/problem";
import { matchUrl, toPathAndQuery } from "./matchUrl";
import { type AnyMock } from "./types";

/** Everything under this prefix is faked. It is the `servers` entry of the contract. */
const API_PATH_PREFIX = "/api";

const JSON_CONTENT_TYPE = "application/json";
const PROBLEM_CONTENT_TYPE = "application/problem+json";
const DEFAULT_STATUS = 200;

/**
 * The slice of Playwright's `Route` the handler uses. Playwright's own `Route`
 * satisfies it, and a unit test can satisfy it with twenty lines.
 */
export type RouteLike = {
  request: () => { method: () => string; url: () => string };
  fulfill: (response: {
    status: number;
    headers: Record<string, string>;
    body: string;
  }) => Promise<void>;
};

/** One request that went through the handler. */
export type MockCall = {
  method: string;
  url: string;
  /** The `matchUrl` that answered, `null` when no mock did. */
  matchUrl: string | null;
};

/** A mock and how many times it answered. */
export type MockUsage = {
  mock: AnyMock;
  /** Its position in the list that was installed. */
  index: number;
  calls: number;
};

/** What the mocks did, for diagnosis. */
export type MockReport = {
  used: MockUsage[];
  unused: MockUsage[];
  calls: MockCall[];
  unmatched: MockCall[];
};

export type InstallMocksOptions = {
  /**
   * Check every body against the schema its mock declares. On by default: a mock out
   * of contract is a test that lies.
   */
  validate?: boolean;
};

/** The handle `installMocks` gives back. */
export type InstalledMocks = {
  report: () => MockReport;
  /**
   * Throws when a request went through that no mock answered, or when a mock built a
   * body its own response schema refuses.
   */
  assertEveryRequestMatched: () => void;
};

/** The same, plus the handler itself, for whoever drives it without a browser. */
export type MockHandler = InstalledMocks & {
  handle: (route: RouteLike) => Promise<void>;
};

/** A mock that matched, with the position it was registered at. */
export type MockMatch = {
  mock: AnyMock;
  index: number;
};

/** `GET /api/products`, the way a message reads it. */
export function describeMock(mock: AnyMock): string {
  return `${mock.method ?? "ANY"} ${mock.matchUrl}`;
}

/**
 * The mock that answers this request, or `undefined`.
 *
 * Keeps the mocks whose method matches (none declared means any) and whose `matchUrl`
 * matches, then takes the highest `priority` (default 0); at equal priority the one
 * registered **last** wins, so a test covers its scenario by adding its mock at the
 * end. The position is the second key of the sort, so the answer never depends on
 * whether the engine's sort is stable.
 */
export function resolveMock(
  mocks: readonly AnyMock[],
  method: string,
  url: string,
): MockMatch | undefined {
  const wantedMethod = method.toUpperCase();

  const candidates = mocks
    .map((mock, index) => ({ mock, index }))
    .filter(
      ({ mock }) =>
        (mock.method === undefined || mock.method === wantedMethod) &&
        matchUrl(mock.matchUrl, url),
    );

  candidates.sort(
    (left, right) =>
      (right.mock.priority ?? 0) - (left.mock.priority ?? 0) ||
      right.index - left.index,
  );

  return candidates[0];
}

/** The message of a request nobody answered: what was asked, and what was on offer. */
export function noMockMessage(
  method: string,
  url: string,
  mocks: readonly AnyMock[],
): string {
  const offered =
    mocks.length === 0
      ? "  (no mock was installed)"
      : mocks
          .map((mock, index) => `  [${String(index)}] ${describeMock(mock)}`)
          .join("\n");

  return [
    `No mock matched ${method} ${toPathAndQuery(url)}`,
    "Installed mocks:",
    offered,
    'Add a mock for it, or widen a matchUrl: a pattern without a trailing "*" never matches a URL that carries a query.',
  ].join("\n");
}

function formatSchemaError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return JSON.stringify(error);
}

export function invalidBodyMessage(
  mock: AnyMock,
  body: unknown,
  error: unknown,
): string {
  return [
    `The mock ${describeMock(mock)} built a body its response schema rejects.`,
    `Body: ${JSON.stringify(body)}`,
    `Issues: ${formatSchemaError(error)}`,
    "Build the body with the factories of e2e/mocks/factories: a body out of contract is a test that lies.",
  ].join("\n");
}

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function isApiRequest(url: URL): boolean {
  return (
    url.pathname === API_PATH_PREFIX ||
    url.pathname.startsWith(`${API_PATH_PREFIX}/`)
  );
}

/** Lower case keys, so a mock header replaces the default instead of doubling it. */
export function mergeHeaders(
  defaults: Record<string, string>,
  extra: Record<string, string> | undefined,
): Record<string, string> {
  const merged = { ...defaults };
  for (const [name, value] of Object.entries(extra ?? {})) {
    merged[name.toLowerCase()] = value;
  }
  return merged;
}

/**
 * The whole deciding, without a page: which mock answers, how long it waits, what it
 * answers with, and what went wrong.
 */
export function createMockHandler(
  mocks: readonly AnyMock[],
  options: InstallMocksOptions = {},
): MockHandler {
  const validate = options.validate !== false;
  const installed = [...mocks];
  const callsByIndex = new Map<number, number>();
  const calls: MockCall[] = [];
  const unmatched: MockCall[] = [];
  const invalid: string[] = [];

  /**
   * Answers a request that went wrong on our side with a real `Problem`, so the page
   * gets an answer instead of hanging: the test then fails on the recorded call and
   * its message, not on a timeout.
   */
  const fulfillWithFailure = async (
    route: RouteLike,
    detail: string,
  ): Promise<void> => {
    const problem = aProblem({ code: "internal_error", status: 500, detail });
    await route.fulfill({
      status: problem.status,
      headers: { "content-type": PROBLEM_CONTENT_TYPE },
      body: JSON.stringify(problem),
    });
  };

  const handle = async (route: RouteLike): Promise<void> => {
    const request = route.request();
    const method = request.method().toUpperCase();
    const url = request.url();

    const match = resolveMock(installed, method, url);

    if (match === undefined) {
      calls.push({ method, url, matchUrl: null });
      unmatched.push({ method, url, matchUrl: null });
      await fulfillWithFailure(route, noMockMessage(method, url, installed));
      return;
    }

    const { mock, index } = match;
    calls.push({ method, url, matchUrl: mock.matchUrl });
    callsByIndex.set(index, (callsByIndex.get(index) ?? 0) + 1);

    if (mock.delay !== undefined && mock.delay > 0) {
      await wait(mock.delay);
    }

    const status =
      mock.status === undefined ? DEFAULT_STATUS : await mock.status();
    const body = await mock.buildResponseBody();

    if (validate && mock.responseSchema !== undefined) {
      const result = mock.responseSchema.safeParse(body);
      if (!result.success) {
        const message = invalidBodyMessage(mock, body, result.error);
        invalid.push(message);
        await fulfillWithFailure(route, message);
        return;
      }
    }

    await route.fulfill({
      status,
      headers: mergeHeaders(
        {
          "content-type":
            status >= 400 ? PROBLEM_CONTENT_TYPE : JSON_CONTENT_TYPE,
        },
        mock.headers,
      ),
      body: body === undefined ? "" : JSON.stringify(body),
    });
  };

  const report = (): MockReport => {
    const usage = installed.map((mock, index) => ({
      mock,
      index,
      calls: callsByIndex.get(index) ?? 0,
    }));

    return {
      used: usage.filter((entry) => entry.calls > 0),
      unused: usage.filter((entry) => entry.calls === 0),
      calls: [...calls],
      unmatched: [...unmatched],
    };
  };

  const assertEveryRequestMatched = (): void => {
    if (invalid.length > 0) {
      throw new Error(invalid.join("\n\n"));
    }
    if (unmatched.length === 0) {
      return;
    }
    const list = unmatched
      .map((call) => `  ${call.method} ${toPathAndQuery(call.url)}`)
      .join("\n");
    throw new Error(`No mock matched these requests:\n${list}`);
  };

  return { handle, report, assertEveryRequestMatched };
}

/**
 * Installs the mocks on the page and gives back a handle to ask what they did.
 *
 * ```ts
 * const mocks = await installMocks(page, [...baseScenario, createLookupMock([...])]);
 * await page.goto("/cerca/assistita");
 * mocks.assertEveryRequestMatched();
 * ```
 */
export async function installMocks(
  page: Page,
  mocks: readonly AnyMock[],
  options: InstallMocksOptions = {},
): Promise<InstalledMocks> {
  const handler = createMockHandler(mocks, options);

  await page.route(isApiRequest, async (route) => {
    await handler.handle(route);
  });

  return {
    report: handler.report,
    assertEveryRequestMatched: handler.assertEveryRequestMatched,
  };
}

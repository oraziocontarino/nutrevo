/**
 * What every hook test needs: a real store, and a server that answers.
 *
 * The store is the one the apps build — `createNutrevoStore` — so the middleware, the
 * whitelist and the tags are the real ones. Only the network is faked, and it is
 * faked at `fetch`, which is the single place the client speaks HTTP from.
 */
import { createElement, type ReactNode } from "react";
import { Provider } from "react-redux";
import { renderHook } from "@testing-library/react";
import { vi } from "vitest";
import {
  createMemoryTokenStorage,
  createNutrevoStore,
  type AppStore,
} from "@nutrevo/api-client";

export const TEST_BASE_URL = "http://nutrevo.test";

/** One call the client made, in the terms a test cares about. */
export interface RecordedRequest {
  method: string;
  path: string;
  search: URLSearchParams;
  body: unknown;
}

export type Route = (
  request: RecordedRequest,
) => Response | Promise<Response> | undefined;

/** A JSON answer, the way the API sends one. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/** An `application/problem+json` answer, the way the API sends an error. */
export function problem(
  status: number,
  code: string,
  extra: Record<string, unknown> = {},
): Response {
  return new Response(
    JSON.stringify({
      type: `https://nutrevo.local/problems/${code}`,
      title: code,
      status,
      code,
      ...extra,
    }),
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

/**
 * Puts a fake server in place of `fetch` and gives back the list of calls it saw, in
 * order. The list grows as the test runs.
 */
export function installFetch(route: Route): RecordedRequest[] {
  const calls: RecordedRequest[] = [];

  const handler = vi.fn(async (input: unknown, init?: RequestInit) => {
    const request =
      input instanceof Request ? input : new Request(String(input), init);
    const url = new URL(request.url, TEST_BASE_URL);
    const text = await request.text();

    const recorded: RecordedRequest = {
      method: request.method,
      path: url.pathname,
      search: url.searchParams,
      body: text === "" ? undefined : (JSON.parse(text) as unknown),
    };
    calls.push(recorded);

    return route(recorded) ?? json({}, 200);
  });

  vi.stubGlobal("fetch", handler);
  return calls;
}

export function createTestStore(): AppStore {
  return createNutrevoStore({
    baseUrl: TEST_BASE_URL,
    tokenStorage: createMemoryTokenStorage(),
  });
}

/** `renderHook`, with the hook mounted under a real Nutrevo store. */
export function renderHookWithStore<TProps, TResult>(
  hook: (props: TProps) => TResult,
  options: { store?: AppStore; initialProps?: TProps } = {},
) {
  const store = options.store ?? createTestStore();

  // No JSX anywhere in this package, test files included: `createElement` says the
  // same thing and keeps the file a `.ts`.
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(Provider, { store, children });

  const rendered = renderHook(hook, {
    wrapper,
    ...(options.initialProps !== undefined && {
      initialProps: options.initialProps,
    }),
  });

  return Object.assign(rendered, { store });
}

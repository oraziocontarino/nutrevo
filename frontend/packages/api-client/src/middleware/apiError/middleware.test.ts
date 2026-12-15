/**
 * The order of business of the middleware, proved on hand built rejections: no server,
 * no network, no screen. What is checked is the behaviour — who keeps quiet, who speaks,
 * who ends the session — not which function called which.
 */
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";
import { problemTypeOf } from "@nutrevo/contracts";
import type { ProblemCode } from "@nutrevo/contracts";
import {
  authSlice,
  sessionStarted,
  selectAuthStatus,
  selectAccessToken,
} from "../../slices/authSlice.js";
import {
  clearApiErrorListeners,
  onApiError,
  type ApiErrorEvent,
} from "./bus.js";
import { apiErrorMiddleware } from "./middleware.js";

function makeStore() {
  return configureStore({
    reducer: { auth: authSlice.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(apiErrorMiddleware),
  });
}

/** The shape RTK Query gives a rejection carrying a value. */
function rejection(endpointName: string, payload: unknown) {
  return {
    type: `api/executeQuery/rejected`,
    payload,
    error: { message: "Rejected" },
    meta: {
      requestId: "request-1",
      requestStatus: "rejected" as const,
      rejectedWithValue: true,
      arg: { endpointName, type: "query" },
      aborted: false,
      condition: false,
    },
  };
}

function problem(status: number, code: ProblemCode, traceId?: string) {
  return {
    status,
    data: {
      type: problemTypeOf(code),
      title: "Something",
      status,
      code,
      ...(traceId !== undefined && { traceId }),
    },
  };
}

let events: ApiErrorEvent[];
let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  events = [];
  onApiError((event) => events.push(event));
  logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  clearApiErrorListeners();
  logged.mockRestore();
});

describe("the api error middleware", () => {
  it("lets through anything that is not a rejection with a value", () => {
    const store = makeStore();
    store.dispatch({ type: "somewhere/else" });
    expect(events).toHaveLength(0);
  });

  it("keeps quiet about a whitelisted error and logs nothing", () => {
    const store = makeStore();
    store.dispatch(rejection("login", problem(401, "invalid_credentials")));

    expect(events).toHaveLength(0);
    expect(logged).not.toHaveBeenCalled();
  });

  it("leaves the session alone when the 401 is whitelisted", () => {
    const store = makeStore();
    store.dispatch(
      sessionStarted({
        accessToken: "a",
        refreshToken: "r",
        expiresAt: "2026-03-14T08:00:00.000Z",
        user: {
          id: "u1",
          email: "sara@example.com",
          displayName: "Sara",
          role: "user",
          hasPassword: true,
          linkedProviders: [],
        },
      }),
    );

    store.dispatch(rejection("login", problem(401, "invalid_credentials")));

    expect(selectAuthStatus(store.getState())).toBe("authenticated");
  });

  it("emits a 4xx with the code of the contract, once", () => {
    const store = makeStore();
    store.dispatch(
      rejection("getRanking", problem(404, "ranking_not_found", "trace-9")),
    );

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      outcome: "request-failure",
      messageKey: "apiError.code.ranking_not_found",
      error: { endpoint: "getRanking", status: 404, traceId: "trace-9" },
    });
    expect(logged).toHaveBeenCalledOnce();
  });

  it("says the same generic thing for a 5xx and for a missing network", () => {
    const store = makeStore();
    store.dispatch(rejection("listProducts", problem(500, "internal_error")));
    store.dispatch(
      rejection("listProducts", { status: "FETCH_ERROR", error: "offline" }),
    );

    expect(events.map((event) => event.outcome)).toEqual([
      "service-failure",
      "service-failure",
    ]);
    expect(events.map((event) => event.messageKey)).toEqual([
      "apiError.generic",
      "apiError.offline",
    ]);
  });

  it("treats an unreadable answer as a failure of the service", () => {
    const store = makeStore();
    store.dispatch(
      rejection("getProduct", {
        status: "PARSING_ERROR",
        originalStatus: 200,
        data: "<html>",
        error: "Unexpected token",
      }),
    );

    expect(events[0]?.outcome).toBe("service-failure");
    expect(events[0]?.messageKey).toBe("apiError.generic");
  });

  it("ends the session on a 401 that nobody claimed", () => {
    const store = makeStore();
    store.dispatch(
      sessionStarted({
        accessToken: "a",
        refreshToken: "r",
        expiresAt: "2026-03-14T08:00:00.000Z",
        user: {
          id: "u1",
          email: "sara@example.com",
          displayName: "Sara",
          role: "user",
          hasPassword: true,
          linkedProviders: [],
        },
      }),
    );

    store.dispatch(rejection("listFavorites", problem(401, "session_expired")));

    expect(selectAuthStatus(store.getState())).toBe("anonymous");
    expect(selectAccessToken(store.getState())).toBeNull();
    expect(events[0]).toMatchObject({
      outcome: "session-ended",
      messageKey: "apiError.sessionEnded",
    });
  });

  it("handles a rejection that does not say which endpoint it came from", () => {
    const store = makeStore();
    store.dispatch({
      type: "api/executeQuery/rejected",
      payload: problem(500, "internal_error"),
      error: { message: "Rejected" },
      meta: {
        requestId: "request-2",
        requestStatus: "rejected" as const,
        rejectedWithValue: true,
        aborted: false,
        condition: false,
      },
    });

    expect(events[0]?.error.endpoint).toBe("unknown");
  });
});

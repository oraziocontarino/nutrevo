/**
 * The two things about `baseApi.ts` that are easy to get wrong and expensive to find
 * later: which operations go without a token, and a burst of 401s firing a burst of
 * renewals.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import openapi from "@nutrevo/contracts/openapi.json";
import { PUBLIC_ENDPOINTS } from "./baseApi.js";
import { meApi } from "./enhanced/me.js";
import { clearApiErrorListeners } from "./middleware/apiError/bus.js";
import {
  sessionStarted,
  selectAccessToken,
  selectAuthStatus,
} from "./slices/authSlice.js";
import { createNutrevoStore } from "./store.js";
import {
  createMemoryTokenStorage,
  type StoredSession,
} from "./tokenStorage.js";

const session: StoredSession = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  expiresAt: "2026-03-14T08:00:00.000Z",
  user: {
    id: "6710f2b1c8a4e2b9d1f0a3c7",
    email: "sara@example.com",
    displayName: "Sara",
    role: "user",
    hasPassword: true,
    linkedProviders: [],
  },
};

const renewed: StoredSession = {
  ...session,
  accessToken: "access-2",
  refreshToken: "refresh-2",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The `operationId`s `contracts/openapi.json` declares without `bearerAuth`. */
function openOperationIds(): string[] {
  const ids: string[] = [];
  const { paths } = openapi;
  if (!isRecord(paths)) {
    return ids;
  }
  for (const operations of Object.values(paths)) {
    if (!isRecord(operations)) {
      continue;
    }
    for (const operation of Object.values(operations)) {
      if (!isRecord(operation)) {
        continue;
      }
      const security = operation["security"];
      const operationId = operation["operationId"];
      if (
        typeof operationId === "string" &&
        Array.isArray(security) &&
        security.length === 0
      ) {
        ids.push(operationId);
      }
    }
  }
  return ids;
}

describe("the public operations", () => {
  it("are exactly the ones the contract declares without bearerAuth", () => {
    expect([...PUBLIC_ENDPOINTS].sort()).toEqual(openOperationIds().sort());
  });
});

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function problemResponse(status: number, code: string): Response {
  return new Response(
    JSON.stringify({
      type: `https://nutrevo.local/problems/${code}`,
      title: "Unauthorized",
      status,
      code,
    }),
    { status, headers: { "content-type": "application/problem+json" } },
  );
}

afterEach(() => {
  clearApiErrorListeners();
  vi.unstubAllGlobals();
});

describe("baseQueryWithReauth", () => {
  let refreshCalls: number;
  let authorizations: (string | null)[];

  function install(onRefresh: () => Response): void {
    refreshCalls = 0;
    authorizations = [];
    const handler = vi.fn((input: unknown, init?: RequestInit) => {
      const request =
        input instanceof Request ? input : new Request(String(input), init);
      const url = new URL(request.url, "http://nutrevo.test");

      if (url.pathname === "/api/auth/refresh") {
        refreshCalls += 1;
        // A renewal that answers immediately would still be serialized, but a tick of
        // delay is what a real one costs and what makes the race real.
        return new Promise<Response>((resolve) => {
          setTimeout(() => {
            resolve(onRefresh());
          }, 5);
        });
      }

      authorizations.push(request.headers.get("authorization"));
      if (
        request.headers.get("authorization") === `Bearer ${session.accessToken}`
      ) {
        return Promise.resolve(problemResponse(401, "session_expired"));
      }
      return Promise.resolve(
        jsonResponse(
          { items: [], meta: { page: 1, pageSize: 20, total: 0 } },
          200,
        ),
      );
    });
    vi.stubGlobal("fetch", handler);
  }

  function makeStore() {
    const store = createNutrevoStore({
      baseUrl: "http://nutrevo.test",
      tokenStorage: createMemoryTokenStorage(),
    });
    store.dispatch(sessionStarted(session));
    return store;
  }

  beforeEach(() => {
    refreshCalls = 0;
    authorizations = [];
  });

  it("renews once for three requests that meet a 401 together", async () => {
    install(() => jsonResponse(renewed, 200));
    const store = makeStore();

    await Promise.all([
      store.dispatch(meApi.endpoints.listFavorites.initiate({})),
      store.dispatch(meApi.endpoints.listHistory.initiate({})),
      store.dispatch(meApi.endpoints.getDietaryPreferences.initiate()),
    ]);

    expect(refreshCalls).toBe(1);
    expect(selectAccessToken(store.getState())).toBe(renewed.accessToken);
    // Three first attempts with the dead token, three retries with the fresh one.
    expect(authorizations).toEqual([
      `Bearer ${session.accessToken}`,
      `Bearer ${session.accessToken}`,
      `Bearer ${session.accessToken}`,
      `Bearer ${renewed.accessToken}`,
      `Bearer ${renewed.accessToken}`,
      `Bearer ${renewed.accessToken}`,
    ]);
  });

  it("ends the session when the renewal is refused", async () => {
    install(() => problemResponse(401, "session_expired"));
    const store = makeStore();

    await store.dispatch(meApi.endpoints.listFavorites.initiate({}));

    expect(refreshCalls).toBe(1);
    expect(selectAuthStatus(store.getState())).toBe("anonymous");
    expect(selectAccessToken(store.getState())).toBeNull();
  });

  it("ends the session when the renewal answers something that is not a session", async () => {
    install(() => jsonResponse({ accessToken: "only-this" }, 200));
    const store = makeStore();

    await store.dispatch(meApi.endpoints.listFavorites.initiate({}));

    expect(selectAuthStatus(store.getState())).toBe("anonymous");
  });
});

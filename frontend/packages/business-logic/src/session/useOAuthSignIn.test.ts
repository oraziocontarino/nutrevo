/**
 * The two halves of a sign in through a provider, and the line nobody may cross: the
 * hook gives back an address, it does not go there. Were it to navigate, the package
 * would have to name `window` or `Linking`, and one of the two apps would stop
 * compiling.
 */
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { selectIsAuthenticated } from "@nutrevo/api-client";
import {
  createTestStore,
  installFetch,
  json,
  problem,
  renderHookWithStore,
} from "../test/harness.js";
import { useOAuthSignIn } from "./useOAuthSignIn.js";

const start = {
  authorizationUrl: "https://accounts.example.com/o/oauth2/v2/auth?x=1",
  state: "state-1",
};

const session = {
  accessToken: "access-1",
  refreshToken: "refresh-1",
  expiresAt: "2126-03-14T08:00:00.000Z",
  user: {
    id: "6710f2b1c8a4e2b9d1f0a3c7",
    email: "sara@example.com",
    displayName: "Sara",
    role: "user",
    hasPassword: false,
    linkedProviders: ["google"],
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useOAuthSignIn", () => {
  it("hands back where to send the user, and sends nobody", async () => {
    const calls = installFetch(() => json(start));
    const { result } = renderHookWithStore(() => useOAuthSignIn());

    let outcome: Awaited<ReturnType<typeof result.current.start>> | undefined;
    await act(async () => {
      outcome = await result.current.start(
        "google",
        "https://nutrevo.local/auth/callback/google",
      );
    });

    expect(outcome).toEqual({ ok: true, start });
    const call = calls.at(-1);
    expect(call?.path).toBe("/api/auth/oauth/google/start");
    expect(call?.search.get("redirectUri")).toBe(
      "https://nutrevo.local/auth/callback/google",
    );
  });

  it("trades the code for a session and opens it", async () => {
    installFetch(() => json(session));
    const store = createTestStore();
    const { result } = renderHookWithStore(() => useOAuthSignIn(), { store });

    await act(async () => {
      await result.current.complete("google", {
        code: "code-1",
        state: "state-1",
        redirectUri: "https://nutrevo.local/auth/callback/google",
      });
    });

    await waitFor(() => {
      expect(selectIsAuthenticated(store.getState())).toBe(true);
    });
  });

  it("gives the callback page the code it has to explain", async () => {
    installFetch(() => problem(400, "oauth_state_invalid"));
    const store = createTestStore();
    const { result } = renderHookWithStore(() => useOAuthSignIn(), { store });

    let outcome:
      | Awaited<ReturnType<typeof result.current.complete>>
      | undefined;
    await act(async () => {
      outcome = await result.current.complete("google", {
        code: "code-1",
        state: "stale",
        redirectUri: "https://nutrevo.local/auth/callback/google",
      });
    });

    expect(outcome?.ok).toBe(false);
    expect(outcome?.ok === false && outcome.code).toBe("oauth_state_invalid");
    expect(selectIsAuthenticated(store.getState())).toBe(false);
  });
});

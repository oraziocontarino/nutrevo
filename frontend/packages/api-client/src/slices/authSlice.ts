/**
 * Who is signed in, as far as the interface is concerned.
 *
 * The tokens live **in memory**, here; `TokenStorage` is only where they are parked so
 * that closing the app does not sign the user out. `user` is the identity the session was
 * opened with — it arrives bundled with the tokens in `LoginResponse`, and the middleware
 * and the route guards need it synchronously. The up to date profile stays server data
 * and is read with `useGetCurrentUserQuery`, never copied in here (CLAUDE.md, «Regole che
 * non si discutono»).
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import type { SessionUser } from "@nutrevo/contracts";
import type { WithNutrevoExtra } from "../extra.js";
import type { StoredSession } from "../tokenStorage.js";

/** How much is known about the session right now. */
export type AuthStatus =
  /** The storage has not been read yet: the app shows neither signed in nor signed out. */
  "unknown" | "authenticated" | "anonymous";

export interface AuthState {
  status: AuthStatus;
  accessToken: string | null;
  refreshToken: string | null;
  /** When the access token stops being accepted, ISO 8601, or `null`. */
  expiresAt: string | null;
  user: SessionUser | null;
}

const initialState: AuthState = {
  status: "unknown",
  accessToken: null,
  refreshToken: null,
  expiresAt: null,
  user: null,
};

function adopt(state: AuthState, session: StoredSession): void {
  state.status = "authenticated";
  state.accessToken = session.accessToken;
  state.refreshToken = session.refreshToken;
  state.expiresAt = session.expiresAt;
  state.user = session.user;
}

function forget(state: AuthState): void {
  state.status = "anonymous";
  state.accessToken = null;
  state.refreshToken = null;
  state.expiresAt = null;
  state.user = null;
}

/**
 * Reads the session parked by a previous run. Dispatched once at start up by
 * `createNutrevoStore`; never throws, because storage can be denied or hold rubbish.
 */
export const rehydrateSession = createAsyncThunk<
  StoredSession | null,
  void,
  WithNutrevoExtra
>("auth/rehydrateSession", async (_argument, { extra }) => {
  try {
    return await extra.tokenStorage.get();
  } catch {
    return null;
  }
});

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    /** A sign in succeeded, or a renewal handed back a whole new session. */
    sessionStarted: (state, action: PayloadAction<StoredSession>) => {
      adopt(state, action.payload);
    },
    /**
     * The session is over: the user signed out, or the API answered 401 and the error
     * middleware decided for everybody. The tokens are dropped on the spot.
     */
    sessionEnded: forget,
  },
  extraReducers: (builder) => {
    // Reading storage is slow enough that a sign in can beat it. Whatever happened
    // while it was reading wins: rehydration only ever fills a session nobody has.
    builder.addCase(rehydrateSession.fulfilled, (state, action) => {
      if (state.status !== "unknown") {
        return;
      }
      if (action.payload === null) {
        forget(state);
        return;
      }
      adopt(state, action.payload);
    });
    builder.addCase(rehydrateSession.rejected, (state) => {
      if (state.status === "unknown") {
        forget(state);
      }
    });
  },
  selectors: {
    selectAuthStatus: (state) => state.status,
    selectAccessToken: (state) => state.accessToken,
    selectRefreshToken: (state) => state.refreshToken,
    selectCurrentUser: (state) => state.user,
    selectIsAuthenticated: (state) => state.status === "authenticated",
    selectIsAdmin: (state) => state.user?.role === "admin",
  },
});

export const { sessionStarted, sessionEnded } = authSlice.actions;
export const {
  selectAuthStatus,
  selectAccessToken,
  selectRefreshToken,
  selectCurrentUser,
  selectIsAuthenticated,
  selectIsAdmin,
} = authSlice.selectors;

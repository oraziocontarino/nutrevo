/**
 * The same world as `baseScenario`, with an administrator signed in.
 *
 * The queue itself is **not** here: it changes when a proposal is decided, so it is
 * built per test by `reviewEditQueueMocks()`, which keeps its own state and would
 * otherwise leak from one test into the next.
 *
 * The session of the administrator is parked by `seedSession(page, anAdminSession())`:
 * the role guard reads it from the auth slice, not from `GET /api/auth/me`.
 */
import { currentUserMock } from "../endpoints";
import { anAdmin } from "../factories/auth";
import { baseScenario } from "./base";
import { type AnyMock } from "../types";

export const adminScenario: readonly AnyMock[] = [
  ...baseScenario,
  // Registered last, so at equal priority it covers the plain user of the base.
  currentUserMock(anAdmin()),
];

/**
 * The same world as `baseScenario`, with an administrator signed in.
 *
 * **Both queues answer, empty.** The panel has two tabs now — proposals and
 * reports — and the selected one asks as soon as it is mounted, so a test about
 * reports would otherwise fail on a call to `/api/admin/review-edits` that it
 * has no reason to know about. These two bricks hold no state and sit at
 * `priority: 0`, so a test that cares installs its own stateful queue at the end
 * of the list and wins: at equal priority the last registered one does.
 *
 * The *stateful* queues are still **not** here: they change when something is
 * decided, and one would leak from a test into the next.
 *
 * The session of the administrator is parked by `seedSession(page, anAdminSession())`:
 * the role guard reads it from the auth slice, not from `GET /api/auth/me`.
 */
import {
  currentUserMock,
  listProductReportsMock,
  listReviewEditsMock,
  providerUsageMock,
} from "../endpoints";
import { anAdmin } from "../factories/auth";
import { baseScenario } from "./base";
import type { AnyMock } from "../types";

export const adminScenario: readonly AnyMock[] = [
  ...baseScenario,
  listReviewEditsMock(),
  listProductReportsMock(),
  // The alerts of the panel read the counter on every tab, so every admin test needs
  // an answer for it; a test about the counter installs its own after this one.
  providerUsageMock(),
  // Registered last, so at equal priority it covers the plain user of the base.
  currentUserMock(anAdmin()),
];

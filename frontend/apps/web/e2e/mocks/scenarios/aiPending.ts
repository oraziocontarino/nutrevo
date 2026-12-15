/**
 * A search that is still going: the AI is reading pages and has not answered yet.
 *
 * Every reading answers `pending`, so the waiting state stays on screen for as long
 * as the test looks at it — without a single wait on a clock. A test that wants the
 * search to settle adds its own `getLookupMock([...])` at the end of the list.
 */
import { createLookupMock, getLookupMock } from "../endpoints";
import { aPendingLookup } from "../factories/lookup";
import { baseScenario } from "./base";
import { PRIORITY, type AnyMock } from "../types";

export const aiPendingScenario: readonly AnyMock[] = [
  ...baseScenario,
  createLookupMock([aPendingLookup()], { priority: PRIORITY.BASE }),
  getLookupMock([aPendingLookup()], { priority: PRIORITY.BASE }),
];

/**
 * The service is in trouble: whatever is asked, it answers `500`.
 *
 * One mock, at `priority: 100`, matching every method and every path under `/api`.
 * It is the only legitimate use of that priority: a blanket over everything, which a
 * test still covers by adding the one call it wants to succeed.
 *
 * The body is a real `Problem`, as `application/problem+json`: that is what makes the
 * error middleware decide `service-failure` and the app show its notice. A body of
 * any other shape would make nothing happen at all.
 */
import { aProblem } from "../factories/problem";
import { ProblemResponseSchema } from "../factories/problem";
import { PRIORITY, type AnyMock, type SchemaAwareMock } from "../types";
import type { Problem } from "@nutrevo/contracts";

const outage: SchemaAwareMock<Problem> = {
  matchUrl: "/api*",
  priority: PRIORITY.CATCH_ALL,
  status: () => Promise.resolve(500),
  buildResponseBody: () =>
    Promise.resolve(aProblem({ code: "internal_error", status: 500 })),
  responseSchema: ProblemResponseSchema,
};

export const serverDownScenario: readonly AnyMock[] = [outage];

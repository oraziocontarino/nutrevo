/**
 * Where an answer of the model was wrong, in a form that can be kept.
 *
 * A refused answer used to be recorded as `invalid_response` and nothing else, so
 * nobody could tell which field the model had got wrong. The paths and the codes of
 * the contestations of Zod say it, and they are **ours**: they come from our schema.
 *
 * What is never kept is the text of the answer, nor the `message` or the `input` of an
 * issue (both can quote it). The words came from a web page a stranger can write on,
 * and would end up in our logs and in the panel.
 */
import { z } from "@nutrevo/contracts";

/** At most this many contestations are kept: a model that is wrong everywhere is one fact. */
export const MAX_REJECTED_FIELDS = 12;

/** The longest a kept entry is. A key chosen by the model, in a record, cannot grow it. */
const MAX_ENTRY_LENGTH = 120;

/** `path:code` for every contestation, bounded. The root is written `(root)`. */
export function compactIssues(error: z.ZodError): string[] {
  return error.issues.slice(0, MAX_REJECTED_FIELDS).map((issue) => {
    const path = issue.path.map(String).join(".");
    return `${path === "" ? "(root)" : path}:${issue.code}`.slice(
      0,
      MAX_ENTRY_LENGTH,
    );
  });
}

/** The contestations behind a thrown failure, when the failure came from a schema. */
export function rejectedFieldsOf(error: unknown): string[] | undefined {
  if (error instanceof Error && error.cause instanceof z.ZodError) {
    return compactIssues(error.cause);
  }

  return undefined;
}

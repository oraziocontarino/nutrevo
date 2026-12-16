/**
 * The proposals waiting for an administrator, and the decision itself.
 *
 * Only the `pending` ones: a decided proposal belongs to the history of its
 * evaluation, not to a queue. Deciding invalidates the tags in `api-client`, so
 * nothing here calls `refetch()`.
 *
 * **Every decision about a proposal is here or next door, and none of it is in a
 * screen.** The panel lives on both surfaces now (CLAUDE.md, «Le superfici»), so
 * anything written inside an `onPress` would have to be written twice and would
 * differ at the first change, with no test to notice.
 *
 * The split between the two ways of deciding is the same one the reports queue
 * makes, and for the same reason:
 *
 *  - **approving** is one gesture and needs no words: the contract asks for no
 *    body at all;
 *  - **rejecting** always needs a reason, so it is a form —
 *    `useReviewEditDecisionForm`, next door, the way
 *    `useProductReportDecisionForm` sits next to `useAdminProductReportQueue`.
 *
 * `pendingIds` therefore covers approving only. While a rejection is in flight it
 * is its own form that says so, with `isSubmitting`, because that is where the
 * administrator is looking.
 */
import { useCallback, useState } from "react";
import {
  useApproveReviewEditMutation,
  useListReviewEditsQuery,
} from "@nutrevo/api-client";
import type { PaginationMeta, ReviewEdit } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface AdminReviewEditQueueOptions {
  page?: number;
  pageSize?: number;
}

export interface AdminReviewEditQueue {
  items: ReviewEdit[];
  meta: PaginationMeta | undefined;
  approve: (reviewEditId: string) => void;
  /** The proposals whose approval has not come back yet. */
  pendingIds: string[];
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

export function useAdminReviewEditQueue(
  options: AdminReviewEditQueueOptions = {},
): AdminReviewEditQueue {
  const { page, pageSize } = options;

  const { data, isLoading, isFetching, error } = useListReviewEditsQuery({
    status: "pending",
    ...(page !== undefined && { page }),
    ...(pageSize !== undefined && { pageSize }),
  });

  const [approveReviewEdit] = useApproveReviewEditMutation();

  const [deciding, setDeciding] = useState<ReadonlySet<string>>(new Set());

  const settle = useCallback((reviewEditId: string) => {
    setDeciding((current) => {
      if (!current.has(reviewEditId)) {
        return current;
      }
      const next = new Set(current);
      next.delete(reviewEditId);
      return next;
    });
  }, []);

  const approve = useCallback(
    (reviewEditId: string) => {
      setDeciding((current) => new Set(current).add(reviewEditId));
      void (async () => {
        // `review_edit_not_pending` is whitelisted: another administrator got there
        // first, and the queue reloading is the whole answer.
        await approveReviewEdit({ reviewEditId });
        settle(reviewEditId);
      })();
    },
    [approveReviewEdit, settle],
  );

  return {
    items: data?.items ?? [],
    meta: data?.meta,
    approve,
    pendingIds: [...deciding],
    isLoading,
    isFetching,
    error,
  };
}

/**
 * The proposals waiting for an administrator, and the decision itself.
 *
 * Only the `pending` ones: a decided proposal belongs to the history of its
 * evaluation, not to a queue. Deciding invalidates the tags in `api-client`, so
 * nothing here calls `refetch()`.
 */
import { useCallback, useState } from "react";
import {
  useApproveReviewEditMutation,
  useListReviewEditsQuery,
  useRejectReviewEditMutation,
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
  reject: (reviewEditId: string, reason: string) => void;
  /** The proposals whose decision has not come back yet. */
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
  const [rejectReviewEdit] = useRejectReviewEditMutation();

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

  const reject = useCallback(
    (reviewEditId: string, reason: string) => {
      setDeciding((current) => new Set(current).add(reviewEditId));
      void (async () => {
        await rejectReviewEdit({
          reviewEditId,
          rejectReviewEditRequest: { reason },
        });
        settle(reviewEditId);
      })();
    },
    [rejectReviewEdit, settle],
  );

  return {
    items: data?.items ?? [],
    meta: data?.meta,
    approve,
    reject,
    pendingIds: [...deciding],
    isLoading,
    isFetching,
    error,
  };
}

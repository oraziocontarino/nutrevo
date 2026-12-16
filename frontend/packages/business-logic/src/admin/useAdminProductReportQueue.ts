/**
 * The queue of product reports, with the filter by state and the one transition
 * that needs no explanation.
 *
 * **Every decision about moderation is here, and none of it is in a screen.** The
 * panel now exists on both surfaces (CLAUDE.md, «Le superfici»), so from today on
 * each change to it would have to be made twice; the only thing that keeps the web
 * and the phone from drifting apart is that the decision lives in one place. A
 * status transition written inside an `onPress` would make the two behave
 * differently at the first change, and no test would notice.
 *
 * The split between the two ways of moving a report is a decision, not an
 * accident:
 *
 *  - **taking a report on** (`take`, → `in_review`) is one gesture and needs no
 *    note: the contract makes the note optional for exactly that transition;
 *  - **closing one** (`resolved`, `dismissed`) always needs a note, so it is a
 *    form — `useProductReportDecisionForm`, next door, the way `useReviewEditForm`
 *    sits next to its domain hook.
 *
 * The filter is held here rather than by the screen for the same reason: «which
 * states an administrator looks at by default» is a decision about moderation.
 * Nothing calls `refetch()` — the transitions invalidate the tags in `api-client`.
 */
import { useCallback, useMemo, useState } from "react";
import {
  useListProductReportsQuery,
  useSetProductReportStatusMutation,
} from "@nutrevo/api-client";
import {
  OPEN_PRODUCT_REPORT_STATUSES,
  ProductReportStatusSchema,
  type AdminProductReport,
  type PaginationMeta,
  type ProductReportStatus,
} from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface AdminProductReportQueueOptions {
  /**
   * Where the queue starts. `undefined` means every state at once, which is **not**
   * the default: an administrator opening the panel is looking for what nobody has
   * read yet, and starting on «everything» buries those under months of closed ones.
   */
  initialStatus?: ProductReportStatus | undefined;
  page?: number;
  pageSize?: number;
}

export interface AdminProductReportQueue {
  items: AdminProductReport[];
  meta: PaginationMeta | undefined;
  /** The state being shown, or `undefined` for all of them. */
  status: ProductReportStatus | undefined;
  setStatus: (status: ProductReportStatus | undefined) => void;
  /** The values a filter may take, in the contract's order. Keys, never words. */
  statusOptions: readonly ProductReportStatus[];
  /** Whether what is on screen still waits for somebody. */
  isShowingOpen: boolean;
  /** Takes a report on: `open` → `in_review`, the one move with no note. */
  take: (reportId: string) => void;
  /** The reports whose transition has not come back yet. */
  pendingIds: string[];
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

/** The state the panel opens on: what nobody has read. */
export const DEFAULT_PRODUCT_REPORT_FILTER: ProductReportStatus = "open";

export function useAdminProductReportQueue(
  options: AdminProductReportQueueOptions = {},
): AdminProductReportQueue {
  const { page, pageSize } = options;

  const [status, setStatus] = useState<ProductReportStatus | undefined>(
    "initialStatus" in options
      ? options.initialStatus
      : DEFAULT_PRODUCT_REPORT_FILTER,
  );

  const { data, isLoading, isFetching, error } = useListProductReportsQuery({
    ...(status !== undefined && { status }),
    ...(page !== undefined && { page }),
    ...(pageSize !== undefined && { pageSize }),
  });

  const [setProductReportStatus] = useSetProductReportStatusMutation();
  const [moving, setMoving] = useState<ReadonlySet<string>>(new Set());

  const settle = useCallback((reportId: string) => {
    setMoving((current) => {
      if (!current.has(reportId)) {
        return current;
      }
      const next = new Set(current);
      next.delete(reportId);
      return next;
    });
  }, []);

  const take = useCallback(
    (reportId: string) => {
      setMoving((current) => new Set(current).add(reportId));
      void (async () => {
        // `product_report_not_open` is whitelisted: another administrator got
        // there first, and the queue reloading is the whole answer.
        await setProductReportStatus({
          reportId,
          updateProductReportStatusRequest: { status: "in_review" },
        });
        settle(reportId);
      })();
    },
    [setProductReportStatus, settle],
  );

  const isShowingOpen = useMemo(
    () =>
      status === undefined ||
      (OPEN_PRODUCT_REPORT_STATUSES as readonly ProductReportStatus[]).includes(
        status,
      ),
    [status],
  );

  return {
    items: data?.items ?? [],
    meta: data?.meta,
    status,
    setStatus,
    statusOptions: ProductReportStatusSchema.options,
    isShowingOpen,
    take,
    pendingIds: [...moving],
    isLoading,
    isFetching,
    error,
  };
}

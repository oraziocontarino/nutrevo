/**
 * What the user has looked at. The history is **the user's data**, not interface
 * state: it lives on the server and is read from the cache, so the phone and the
 * browser show the same list.
 *
 * `record` asks for the source explicitly. There is no sensible default between a scan
 * and a search, and guessing one would quietly make the history lie about how the user
 * got there.
 */
import { useCallback, useState } from "react";
import {
  useDeleteHistoryEntryMutation,
  useListHistoryQuery,
  useRecordHistoryEntryMutation,
} from "@nutrevo/api-client";
import type {
  HistoryEntry,
  HistorySource,
  PaginationMeta,
} from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

export interface HistoryOptions {
  page?: number;
  pageSize?: number;
}

export interface History {
  entries: HistoryEntry[];
  meta: PaginationMeta | undefined;
  record: (productId: string, source: HistorySource) => void;
  remove: (entryId: string) => void;
  /** The entries whose removal has not been answered yet. */
  pendingIds: string[];
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

export function useHistory(options: HistoryOptions = {}): History {
  const { page, pageSize } = options;

  const { data, isLoading, isFetching, error } = useListHistoryQuery({
    ...(page !== undefined && { page }),
    ...(pageSize !== undefined && { pageSize }),
  });

  const [recordEntry] = useRecordHistoryEntryMutation();
  const [deleteEntry] = useDeleteHistoryEntryMutation();

  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());

  const record = useCallback(
    (productId: string, source: HistorySource) => {
      void recordEntry({
        recordHistoryEntryRequest: { productId, source },
      });
    },
    [recordEntry],
  );

  const remove = useCallback(
    (entryId: string) => {
      setPending((current) => new Set(current).add(entryId));
      void (async () => {
        // `history_entry_not_found` is whitelisted: the line was already gone, which
        // is what the user asked for. The list reloads and says so.
        await deleteEntry({ entryId });
        setPending((current) => {
          if (!current.has(entryId)) {
            return current;
          }
          const next = new Set(current);
          next.delete(entryId);
          return next;
        });
      })();
    },
    [deleteEntry],
  );

  return {
    entries: data?.items ?? [],
    meta: data?.meta,
    record,
    remove,
    pendingIds: [...pending],
    isLoading,
    isFetching,
    error,
  };
}

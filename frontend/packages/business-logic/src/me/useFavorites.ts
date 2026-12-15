/**
 * The products the user keeps at hand.
 *
 * The list itself is server data and stays in the RTK Query cache — it is never copied
 * into state here. What *is* kept locally is the handful of products whose heart the
 * user has just tapped and whose answer has not come back yet: `isFavorite` reads that
 * intention first, so the switch flips at once and the list catches up when the tag is
 * invalidated. An intention is interface state, not a second copy of the server's.
 */
import { useCallback, useMemo, useState } from "react";
import {
  useAddFavoriteMutation,
  useListFavoritesQuery,
  useRemoveFavoriteMutation,
} from "@nutrevo/api-client";
import type { Favorite, PaginationMeta } from "@nutrevo/contracts";
import type { QueryError } from "../queryError.js";

/** What the user asked for and has not been answered about yet. */
type PendingIntent = "add" | "remove";

export interface FavoritesOptions {
  page?: number;
  pageSize?: number;
}

export interface Favorites {
  favorites: Favorite[];
  meta: PaginationMeta | undefined;
  isFavorite: (productId: string) => boolean;
  add: (productId: string) => void;
  remove: (productId: string) => void;
  /** The products with an answer still outstanding. */
  pendingIds: string[];
  isLoading: boolean;
  isFetching: boolean;
  error: QueryError | undefined;
}

export function useFavorites(options: FavoritesOptions = {}): Favorites {
  const { page, pageSize } = options;

  const { data, isLoading, isFetching, error } = useListFavoritesQuery({
    ...(page !== undefined && { page }),
    ...(pageSize !== undefined && { pageSize }),
  });

  const [addFavorite] = useAddFavoriteMutation();
  const [removeFavorite] = useRemoveFavoriteMutation();

  const [pending, setPending] = useState<ReadonlyMap<string, PendingIntent>>(
    new Map(),
  );

  const settle = useCallback((productId: string) => {
    setPending((current) => {
      if (!current.has(productId)) {
        return current;
      }
      const next = new Map(current);
      next.delete(productId);
      return next;
    });
  }, []);

  const intend = useCallback((productId: string, intent: PendingIntent) => {
    setPending((current) => new Map(current).set(productId, intent));
  }, []);

  const favorites = useMemo(() => data?.items ?? [], [data]);

  const stored = useMemo(
    () => new Set(favorites.map((favorite) => favorite.product.id)),
    [favorites],
  );

  const isFavorite = useCallback(
    (productId: string) => {
      const intent = pending.get(productId);
      if (intent !== undefined) {
        return intent === "add";
      }
      return stored.has(productId);
    },
    [pending, stored],
  );

  const add = useCallback(
    (productId: string) => {
      intend(productId, "add");
      void (async () => {
        // `favorite_already_exists` is whitelisted: the heart is already full and the
        // intended state is the one the user sees.
        await addFavorite({ productId });
        settle(productId);
      })();
    },
    [addFavorite, intend, settle],
  );

  const remove = useCallback(
    (productId: string) => {
      intend(productId, "remove");
      void (async () => {
        // `not_found` is whitelisted: removing one that is not there already is the
        // wanted result, and the list refreshes either way.
        await removeFavorite({ productId });
        settle(productId);
      })();
    },
    [removeFavorite, intend, settle],
  );

  return {
    favorites,
    meta: data?.meta,
    isFavorite,
    add,
    remove,
    pendingIds: [...pending.keys()],
    isLoading,
    isFetching,
    error,
  };
}

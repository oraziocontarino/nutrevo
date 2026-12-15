/**
 * What belongs to the signed in user: favourites, history, dietary preferences.
 *
 * There is no user identifier in any of these paths: the user comes from the token,
 * and every query carries it. The rows store the bare link and nothing more, so the
 * product and the evaluation shown are always the ones that are published, never a
 * copy that went stale in somebody's favourites.
 */
import type {
  DietaryPreferences,
  Favorite,
  HistoryEntry,
  HistorySource,
  ListFavoritesResponse,
  ListHistoryResponse,
  PaginationQuery,
  SessionUser,
} from "@nutrevo/contracts";
import { AppError } from "../plugins/errorHandler.js";
import { EMPTY_PREFERENCES, type Repositories } from "../repositories/index.js";

/** Everything the routes of the `me` tag do. */
export interface MeService {
  listFavorites(
    user: SessionUser,
    query: PaginationQuery,
  ): Promise<ListFavoritesResponse>;
  addFavorite(
    user: SessionUser,
    productId: string,
    now?: Date,
  ): Promise<Favorite>;
  removeFavorite(user: SessionUser, productId: string): Promise<void>;
  listHistory(
    user: SessionUser,
    query: PaginationQuery,
  ): Promise<ListHistoryResponse>;
  recordHistory(
    user: SessionUser,
    productId: string,
    source: HistorySource,
    now?: Date,
  ): Promise<HistoryEntry>;
  deleteHistoryEntry(user: SessionUser, entryId: string): Promise<void>;
  preferences(user: SessionUser): Promise<DietaryPreferences>;
  replacePreferences(
    user: SessionUser,
    preferences: DietaryPreferences,
    now?: Date,
  ): Promise<DietaryPreferences>;
}

/** Builds the service. */
export function createMeService(repositories: Repositories): MeService {
  /** The product and its judgement, or the error that says which one is missing. */
  async function published(productId: string): Promise<{
    product: Awaited<ReturnType<Repositories["products"]["byId"]>>;
    evaluation: Awaited<
      ReturnType<Repositories["evaluations"]["currentForProduct"]>
    >;
  }> {
    const [product, evaluation] = await Promise.all([
      repositories.products.byId(productId),
      repositories.evaluations.currentForProduct(productId),
    ]);

    return { product, evaluation };
  }

  return {
    async listFavorites(user, query) {
      const page = await repositories.favorites.listForUser(user.id, query);
      const products = await repositories.products.byIds(
        page.items.map((link) => link.productId),
      );
      const evaluations = await repositories.evaluations.currentForProducts(
        page.items.map((link) => link.productId),
      );

      const items: Favorite[] = [];
      for (const link of page.items) {
        const product = products.get(link.productId);
        const evaluation = evaluations.get(link.productId);
        // A favourite whose product or judgement is gone is left out of the page
        // rather than served half built. `meta` still counts the rows, so the
        // client can tell that something has been dropped.
        if (product === undefined || evaluation === undefined) {
          continue;
        }

        items.push({
          id: link.id,
          product,
          evaluation,
          addedAt: link.addedAt.toISOString(),
        });
      }

      return { items, meta: page.meta };
    },

    async addFavorite(user, productId, now = new Date()) {
      const { product, evaluation } = await published(productId);
      if (product === null) {
        throw new AppError("product_not_found");
      }

      // A `Favorite` carries the evaluation, so a product nobody has judged cannot
      // be made into one. Same status as a missing product, different code, so a
      // log says which of the two it was.
      if (evaluation === null) {
        throw new AppError("evaluation_not_found");
      }

      const link = await repositories.favorites.insert(
        user.id,
        product.id,
        now,
      );

      // `null` is the unique index refusing the second one.
      if (link === null) {
        throw new AppError("favorite_already_exists");
      }

      return {
        id: link.id,
        product,
        evaluation,
        addedAt: link.addedAt.toISOString(),
      };
    },

    async removeFavorite(user, productId) {
      const removed = await repositories.favorites.remove(user.id, productId);
      if (!removed) {
        throw new AppError("not_found", {
          detail: "The product is not among the favourites",
        });
      }
    },

    async listHistory(user, query) {
      const page = await repositories.history.listForUser(user.id, query);
      const products = await repositories.products.byIds(
        page.items.map((link) => link.productId),
      );
      const evaluations = await repositories.evaluations.currentForProducts(
        page.items.map((link) => link.productId),
      );

      const items: HistoryEntry[] = [];
      for (const link of page.items) {
        const product = products.get(link.productId);
        const evaluation = evaluations.get(link.productId);
        if (product === undefined || evaluation === undefined) {
          continue;
        }

        items.push({
          id: link.id,
          product,
          evaluation,
          viewedAt: link.viewedAt.toISOString(),
          source: link.source,
        });
      }

      return { items, meta: page.meta };
    },

    async recordHistory(user, productId, source, now = new Date()) {
      const { product, evaluation } = await published(productId);
      if (product === null) {
        throw new AppError("product_not_found");
      }

      if (evaluation === null) {
        throw new AppError("evaluation_not_found");
      }

      const link = await repositories.history.insert(
        user.id,
        product.id,
        source,
        now,
      );

      return {
        id: link.id,
        product,
        evaluation,
        viewedAt: link.viewedAt.toISOString(),
        source: link.source,
      };
    },

    async deleteHistoryEntry(user, entryId) {
      const removed = await repositories.history.remove(user.id, entryId);
      if (!removed) {
        // Somebody else's line reads exactly like one that is not there.
        throw new AppError("history_entry_not_found");
      }
    },

    async preferences(user) {
      const stored = await repositories.preferences.byUser(user.id);
      return stored ?? EMPTY_PREFERENCES;
    },

    async replacePreferences(user, preferences, now = new Date()) {
      return repositories.preferences.replace(user.id, preferences, now);
    },
  };
}

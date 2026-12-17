/**
 * `ProductDraftStorage` on top of `localStorage`: where the web keeps a half-written
 * product between one opening of the form and the next.
 *
 * Nothing here throws. A browser in private mode, or one that refuses storage, keeps
 * the form working with a draft that only lives in the page — which is exactly what
 * it was before this existed.
 */
import type { ProductDraftStorage } from "@nutrevo/business-logic";

const KEY = "nutrevo.productDraft";

export const localStorageProductDraft: ProductDraftStorage = {
  load(): Promise<string | null> {
    try {
      return Promise.resolve(localStorage.getItem(KEY));
    } catch {
      return Promise.resolve(null);
    }
  },
  save(serialized: string): Promise<void> {
    try {
      localStorage.setItem(KEY, serialized);
    } catch {
      // A full or refused store is not a reason to lose the form.
    }
    return Promise.resolve();
  },
  clear(): Promise<void> {
    try {
      localStorage.removeItem(KEY);
    } catch {
      // Nothing to let go of.
    }
    return Promise.resolve();
  },
};

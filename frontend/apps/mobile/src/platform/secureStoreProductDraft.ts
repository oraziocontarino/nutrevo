/**
 * `ProductDraftStorage` on top of `expo-secure-store`: where the phone keeps a
 * half-written product, so a telephone call — or an operating system that closes the
 * application in the background — does not take the work with it.
 *
 * **Why the secure store for something that is not a secret, and why in pieces.**
 * Same answer as `themeStorage`: it is already a dependency, and a new one is a
 * decision that is not ours to take. The store was designed for small values — a
 * product with thirty ingredients is not one — so the draft is cut into pieces of
 * `CHUNK` characters under numbered keys, with the count under its own. A draft that
 * is half written when the process dies is read as **nothing**: the count says how
 * many pieces there must be, and a missing one means the whole is dropped.
 *
 * Nothing here throws. A store that refuses to open leaves the form working with a
 * draft that lives in memory only, which is what it was before this existed.
 */
import * as SecureStore from "expo-secure-store";
import type { ProductDraftStorage } from "@nutrevo/business-logic";

/** `expo-secure-store` only accepts alphanumerics, `.`, `-` and `_`. */
const COUNT_KEY = "nutrevo_product_draft_count";
const pieceKey = (index: number): string =>
  `nutrevo_product_draft_${String(index)}`;

/** Well under what the store takes, in characters (accents cost more bytes). */
const CHUNK = 1000;

/** How many pieces were stored, or 0. */
async function storedCount(): Promise<number> {
  const raw = await SecureStore.getItemAsync(COUNT_KEY);
  const count = raw === null ? 0 : Number(raw);
  return Number.isInteger(count) && count > 0 ? count : 0;
}

export const secureStoreProductDraft: ProductDraftStorage = {
  async load(): Promise<string | null> {
    try {
      const count = await storedCount();
      if (count === 0) {
        return null;
      }
      const pieces: string[] = [];
      for (let index = 0; index < count; index += 1) {
        const piece = await SecureStore.getItemAsync(pieceKey(index));
        if (piece === null) {
          return null;
        }
        pieces.push(piece);
      }
      return pieces.join("");
    } catch {
      return null;
    }
  },

  async save(serialized: string): Promise<void> {
    try {
      const previous = await storedCount();
      const pieces: string[] = [];
      for (let start = 0; start < serialized.length; start += CHUNK) {
        pieces.push(serialized.slice(start, start + CHUNK));
      }
      // The pieces first and the count last: a draft is complete only when the
      // number that vouches for it is written.
      for (const [index, piece] of pieces.entries()) {
        await SecureStore.setItemAsync(pieceKey(index), piece);
      }
      await SecureStore.setItemAsync(COUNT_KEY, String(pieces.length));
      for (let index = pieces.length; index < previous; index += 1) {
        await SecureStore.deleteItemAsync(pieceKey(index));
      }
    } catch {
      // The form still holds it for this run.
    }
  },

  async clear(): Promise<void> {
    try {
      const count = await storedCount();
      await SecureStore.deleteItemAsync(COUNT_KEY);
      for (let index = 0; index < count; index += 1) {
        await SecureStore.deleteItemAsync(pieceKey(index));
      }
    } catch {
      // Nothing to let go of.
    }
  },
};

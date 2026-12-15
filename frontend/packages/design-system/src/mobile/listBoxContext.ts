/**
 * What a `ListBoxItem` needs to know and only its `ListBox` can tell it:
 * whether a key is selected, and what to do when it is pressed.
 *
 * The selection itself travels as `ListBoxSelection`, the platform-free union
 * declared in `../web/listBoxSelection` — a type, erased at build time, so
 * nothing of react-aria reaches the bundle. Sharing the type is the point:
 * "select all" means the same thing on both platforms.
 *
 * Internal: not exported from `index.ts`.
 */
import { createContext, useContext } from "react";

export type ListBoxState = {
  readonly isSelected: (id: string) => boolean;
  readonly toggle: (id: string) => void;
  readonly selectionMode: "none" | "single" | "multiple";
};

export const ListBoxContext = createContext<ListBoxState | null>(null);

export const useListBox = (): ListBoxState | null => useContext(ListBoxContext);

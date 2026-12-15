/**
 * The selection of a `ListBox`, carried without losing anything.
 *
 * react-aria-components reports "select all" (Ctrl+A, or a click-drag over the
 * whole list) as the literal `"all"`, not as a set of keys: the component does
 * not know its items, only the application does. Flattening that to an empty
 * array — what this component used to do — turns a working keyboard shortcut
 * into a silent bug: the user selects everything and nothing is selected.
 *
 * So we keep it, as a discriminated union the caller has to look at. The
 * application owns the list of items, so it is the one that can answer
 * "everything" — and the compiler makes it say how.
 */
import type { Selection } from "react-aria-components";

export type ListBoxSelection =
  /** Every item, present and future: the user asked for the whole list. */
  | { readonly type: "all" }
  /** Exactly these keys, in the order react-aria reports them. */
  | { readonly type: "keys"; readonly keys: readonly string[] };

/** What react-aria gives us → what the caller gets. Total, never lossy. */
export const toListBoxSelection = (selection: Selection): ListBoxSelection =>
  selection === "all"
    ? { type: "all" }
    : { type: "keys", keys: Array.from(selection, String) };

/** What the caller controls the list with → what react-aria understands. */
export const fromListBoxSelection = (selection: ListBoxSelection): Selection =>
  selection.type === "all" ? "all" : new Set<string>(selection.keys);

/**
 * ListBox — a list of options with optional single or multiple selection.
 *
 * RAC's `ListBox`: arrow keys, typeahead and aria-selected come with it. The
 * empty state text arrives as `emptyLabel`.
 *
 * "Select all" (Ctrl+A) works: the selection travels as a `ListBoxSelection`,
 * so the `"all"` react-aria reports survives instead of collapsing to an empty
 * array. Only the application knows the items, so only it can turn "all" into
 * keys — and the union makes it handle that case on purpose.
 */
import type { ReactNode } from "react";
import { ListBox as AriaListBox } from "react-aria-components";
import "./ListBox.css";
import {
  fromListBoxSelection,
  toListBoxSelection,
  type ListBoxSelection,
} from "./listBoxSelection";

export type ListBoxProps = {
  /** The accessible name of the list. */
  readonly label: string;
  readonly selectionMode?: "none" | "single" | "multiple";
  readonly selectedKeys?: ListBoxSelection;
  readonly onSelectionChange?: (selection: ListBoxSelection) => void;
  /** Shown when there are no items. */
  readonly emptyLabel: string;
  /** The `ListBoxItem` elements. */
  readonly children: ReactNode;
};

export function ListBox({
  label,
  selectionMode = "none",
  selectedKeys,
  onSelectionChange,
  emptyLabel,
  children,
}: ListBoxProps) {
  return (
    <AriaListBox
      aria-label={label}
      className="nv-ListBox"
      selectionMode={selectionMode}
      disallowEmptySelection={false}
      renderEmptyState={() => (
        <div className="nv-ListBox-empty">{emptyLabel}</div>
      )}
      {...(selectedKeys === undefined
        ? {}
        : { selectedKeys: fromListBoxSelection(selectedKeys) })}
      {...(onSelectionChange === undefined
        ? {}
        : {
            onSelectionChange: (selection) =>
              onSelectionChange(toListBoxSelection(selection)),
          })}
    >
      {children}
    </AriaListBox>
  );
}

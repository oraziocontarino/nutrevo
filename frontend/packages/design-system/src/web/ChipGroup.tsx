/**
 * ChipGroup — a row of `FilterChip`s that scrolls sideways on a narrow screen
 * instead of wrapping into three cramped lines or being cut off.
 *
 * Two things it gets right that a plain `overflow-x: auto` does not:
 *
 *   - the group has a name (`role="group"` + `aria-label`), so a screen reader
 *     announces "Specie, gruppo" before reading the chips, instead of reading
 *     eight unrelated buttons;
 *   - the scrollbar is hidden but nothing else is. The chips are real buttons,
 *     so Tab walks them and the browser scrolls each one into view by itself —
 *     which is why this is a scroll container with no `tabindex` of its own:
 *     the keyboard already reaches everything inside it. The wheel, the
 *     trackpad and a touch drag all still work; only the bar is invisible.
 *
 * `scroll-snap` lines the chips up at the edge so a half chip never looks like
 * the end of the list.
 *
 * Platform note: the mobile twin is a horizontal `ScrollView` with the same
 * props; React Native has no scrollbar to hide on iOS and hides it by prop.
 */
import type { ReactNode } from "react";
import "./ChipGroup.css";

export type ChipGroupProps = {
  /** The accessible name of the group, already translated: "Specie". */
  readonly label: string;
  /** The chips, usually `FilterChip`s. */
  readonly children: ReactNode;
};

export function ChipGroup({ label, children }: ChipGroupProps) {
  return (
    <div className="nv-ChipGroup" role="group" aria-label={label}>
      {children}
    </div>
  );
}

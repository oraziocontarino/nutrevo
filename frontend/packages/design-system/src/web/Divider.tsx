/**
 * Divider — RAC's `Separator`: a line between two groups.
 *
 * Decorative by default in the sense that matters: it carries `role="separator"`
 * and no name, because the grouping it draws is already told by the headings
 * around it.
 *
 * Platform note: the mobile twin is a one-pixel `View` with the same props.
 */
import { Separator } from "react-aria-components";
import "./Divider.css";

export type DividerOrientation = "horizontal" | "vertical";

export type DividerProps = {
  readonly orientation?: DividerOrientation;
};

export function Divider({ orientation = "horizontal" }: DividerProps) {
  return (
    <Separator
      orientation={orientation}
      className={`nv-Divider nv-Divider--${orientation}`}
    />
  );
}

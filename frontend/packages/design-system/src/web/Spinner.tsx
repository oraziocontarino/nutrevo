/**
 * Spinner — an indeterminate "working" indicator.
 *
 * RAC's `ProgressBar` (role progressbar, indeterminate). `label` is the
 * accessible name only: the drawing itself carries no text. With reduced
 * motion the arc stops turning but stays on screen.
 */
import { ProgressBar } from "react-aria-components";
import "./Spinner.css";
import type { Size } from "./types";

export type SpinnerProps = {
  /** The accessible name, e.g. "Caricamento in corso". */
  readonly label: string;
  readonly size?: Size;
};

export function Spinner({ label, size = "md" }: SpinnerProps) {
  return (
    <ProgressBar
      isIndeterminate
      aria-label={label}
      className={`nv-Spinner nv-Spinner--${size}`}
    >
      <span className="nv-Spinner-arc" aria-hidden="true" />
    </ProgressBar>
  );
}

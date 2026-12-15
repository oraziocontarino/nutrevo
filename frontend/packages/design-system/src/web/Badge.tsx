/**
 * Badge — a short, non-interactive status label.
 *
 * The tone is never told by colour alone: the label is the message and the
 * coloured tones carry a dot besides.
 */
import "./Badge.css";
import type { Size } from "./types";

export type BadgeTone = "neutral" | "good" | "moderate" | "bad" | "accent";

export type BadgeProps = {
  readonly label: string;
  readonly tone?: BadgeTone;
  readonly size?: Size;
};

export function Badge({ label, tone = "neutral", size = "md" }: BadgeProps) {
  return (
    <span className={`nv-Badge nv-Badge--${tone} nv-Badge--${size}`}>
      <span className="nv-Badge-dot" aria-hidden="true" />
      {label}
    </span>
  );
}

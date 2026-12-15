/**
 * Skeleton — a placeholder shaped like the content that is loading.
 *
 * One `role="status"` region, `aria-busy`, named by `label`; the grey shapes
 * are decorative. With reduced motion the pulse stops.
 */
import "./Skeleton.css";

export type SkeletonProps = {
  readonly shape?: "text" | "block" | "circle";
  /** Number of lines, for `shape="text"` only. */
  readonly lines?: number;
  /** The accessible name, e.g. "Caricamento del contenuto". */
  readonly label: string;
};

export function Skeleton({ shape = "text", lines = 1, label }: SkeletonProps) {
  const count = shape === "text" ? Math.max(1, Math.floor(lines)) : 1;

  return (
    <div
      className={`nv-Skeleton nv-Skeleton--${shape}`}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      {Array.from({ length: count }, (_, index) => (
        <span key={index} className="nv-Skeleton-shape" aria-hidden="true" />
      ))}
    </div>
  );
}

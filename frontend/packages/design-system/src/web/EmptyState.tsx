/**
 * EmptyState — what to show when there is nothing to show.
 *
 * Title and description arrive translated; the icon and the action are nodes
 * the application composes (an `Button`, usually).
 */
import type { ReactNode } from "react";
import "./EmptyState.css";

export type EmptyStateProps = {
  readonly title: string;
  readonly description?: string;
  readonly icon?: ReactNode;
  readonly action?: ReactNode;
};

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="nv-EmptyState">
      {icon === undefined ? null : (
        <div className="nv-EmptyState-icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <h3 className="nv-EmptyState-title">{title}</h3>
      {description === undefined ? null : (
        <p className="nv-EmptyState-description">{description}</p>
      )}
      {action === undefined ? null : (
        <div className="nv-EmptyState-action">{action}</div>
      )}
    </div>
  );
}

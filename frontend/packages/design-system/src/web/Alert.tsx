/**
 * Alert — an inline message about something that happened.
 *
 * The tone is told by icon shape and by the title, never by colour alone.
 * `error` and `warning` are `role="alert"` (read at once), `info` and
 * `success` are `role="status"` (read when the user is idle).
 *
 * The dismiss button is a pair, not two loose props: `onDismiss` and
 * `dismissLabel` are given together or neither is. A button without an
 * accessible name must not exist, so forgetting the label is a compile error
 * here, not a button that quietly fails to appear.
 */
import { type ReactNode } from "react";
import { Button } from "react-aria-components";
import "./Alert.css";

export type AlertTone = "info" | "success" | "warning" | "error";

type AlertBaseProps = {
  readonly tone: AlertTone;
  readonly title: string;
  readonly description?: string;
  /** Replaces the built-in icon of the tone. */
  readonly icon?: ReactNode;
};

/** Dismissable or not: the handler and its accessible name travel together. */
export type AlertDismissProps =
  | { readonly onDismiss?: never; readonly dismissLabel?: never }
  | {
      readonly onDismiss: () => void;
      /** The accessible name of the dismiss button, e.g. "Chiudi l'avviso". */
      readonly dismissLabel: string;
    };

export type AlertProps = AlertBaseProps & AlertDismissProps;

function ToneIcon({ tone }: { readonly tone: AlertTone }) {
  return (
    <svg
      className="nv-Alert-glyph"
      viewBox="0 0 16 16"
      aria-hidden="true"
      focusable="false"
    >
      {tone === "info" ? (
        <path d="M8 7v4M8 4.5v.5M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13z" />
      ) : tone === "success" ? (
        <path d="M5 8.5l2 2 4-4.5M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13z" />
      ) : tone === "warning" ? (
        <path d="M8 6v3.5M8 11.5v.5M8 2L1.5 13.5h13z" />
      ) : (
        <path d="M5.5 5.5l5 5M10.5 5.5l-5 5M5 1.5h6l3.5 3.5v6L11 14.5H5L1.5 11V5z" />
      )}
    </svg>
  );
}

export function Alert({
  tone,
  title,
  description,
  icon,
  onDismiss,
  dismissLabel,
}: AlertProps) {
  const isUrgent = tone === "error" || tone === "warning";

  return (
    <div
      className={`nv-Alert nv-Alert--${tone}`}
      role={isUrgent ? "alert" : "status"}
    >
      <span className="nv-Alert-icon" aria-hidden="true">
        {icon === undefined ? <ToneIcon tone={tone} /> : icon}
      </span>
      <div className="nv-Alert-body">
        <p className="nv-Alert-title">{title}</p>
        {description === undefined ? null : (
          <p className="nv-Alert-description">{description}</p>
        )}
      </div>
      {onDismiss === undefined ? null : (
        <Button
          className="nv-Alert-dismiss"
          aria-label={dismissLabel}
          onPress={onDismiss}
        >
          <svg
            className="nv-Alert-dismissIcon"
            viewBox="0 0 16 16"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </Button>
      )}
    </div>
  );
}

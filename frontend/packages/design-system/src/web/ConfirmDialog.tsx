/**
 * ConfirmDialog — a Dialog for a gesture that cannot be taken back.
 *
 * It is `Dialog` with the one thing a destructive confirmation must have and
 * that nothing enforces when each screen builds its own: a `consequence`, which
 * is **required**. The prop is not called `description` on purpose — a name is a
 * brief, and `description` invites «Sei sicuro?», which tells the reader nothing
 * they did not already know. `consequence` asks for what will actually happen:
 * «il prodotto sparisce dal catalogo per tutti».
 *
 * The confirm button is `danger`, and it is never the only signal: the heading
 * says what is about to happen and the consequence says it in full, so the
 * meaning survives without colour.
 *
 * `children` is for what the gesture still needs before it can be confirmed —
 * a reason field, usually. A dialog with no children is a plain confirmation.
 *
 * Platform note: the mobile twin is the same props over the bottom sheet that
 * `Dialog` is there.
 */
import type { ReactNode } from "react";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import "./ConfirmDialog.css";

export type ConfirmDialogProps = {
  readonly heading: string;
  /**
   * What will actually happen, in the reader's words. Required: a confirmation
   * that only asks «are you sure?» moves the responsibility without informing.
   */
  readonly consequence: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** The label of the destructive action, e.g. «Ritira il prodotto». */
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel?: () => void;
  readonly isPending?: boolean;
  /** Whether the destructive action may be taken yet. */
  readonly isConfirmDisabled?: boolean;
  /** What the gesture still needs: a reason field, usually. */
  readonly children?: ReactNode;
};

export function ConfirmDialog({
  heading,
  consequence,
  isOpen,
  onOpenChange,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  isPending = false,
  isConfirmDisabled = false,
  children,
}: ConfirmDialogProps) {
  const cancel = (): void => {
    onCancel?.();
    onOpenChange(false);
  };

  return (
    <Dialog
      heading={heading}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable
      footer={
        <>
          <Button variant="secondary" onPress={cancel}>
            {cancelLabel}
          </Button>
          <Button
            variant="danger"
            isPending={isPending}
            isDisabled={isConfirmDisabled}
            onPress={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="nv-ConfirmDialog-consequence">{consequence}</p>
      {children}
    </Dialog>
  );
}

/**
 * Dialog — RAC's `ModalOverlay` + `Modal` + `Dialog`.
 *
 * Escape, the focus trap, the return of focus to the trigger and `aria-modal`
 * come from the library: there is nothing to add here but the style.
 *
 * Platform note: on mobile the same name is a modal sheet sliding up from the
 * bottom, because a centred dialog over a phone keyboard is unusable. Same
 * props, different presentation.
 */
import { type ReactNode } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import "./Dialog.css";

export type DialogProps = {
  /** Mandatory: a dialog without a heading has no accessible name. */
  readonly heading: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Whether clicking the backdrop closes it. Escape always does. */
  readonly isDismissable?: boolean;
  readonly children: ReactNode;
  /** The row of actions at the bottom, usually Buttons. */
  readonly footer?: ReactNode;
};

export function Dialog({
  heading,
  isOpen,
  onOpenChange,
  isDismissable = true,
  children,
  footer,
}: DialogProps) {
  return (
    <ModalOverlay
      className="nv-Dialog-overlay"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={isDismissable}
    >
      <Modal className="nv-Dialog-modal">
        <AriaDialog className="nv-Dialog">
          <Heading slot="title" className="nv-Dialog-heading">
            {heading}
          </Heading>
          <div className="nv-Dialog-body">{children}</div>
          {footer === undefined ? null : (
            <div className="nv-Dialog-footer">{footer}</div>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

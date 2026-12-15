/**
 * Sheet — the panel that rises from the bottom. On a phone this is where
 * filters live; on a desktop it is the same thing, lower and wider.
 *
 * Same build as `Drawer`: RAC's `ModalOverlay` + `Modal` + `Dialog`, so Escape,
 * the focus trap, `aria-modal` and the scroll lock underneath are the
 * library's. What differs is the edge it comes from and the height: it never
 * passes `maxHeight`, and the body scrolls inside it.
 *
 * The grabber at the top is a drawing and is hidden from the screen reader: it
 * says "this panel can be dismissed" to the eye, and Escape says it to
 * everyone else.
 *
 * Platform note: the mobile twin is a React Native `Modal` with the same props.
 */
import type { ReactNode } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import "./Sheet.css";

export type SheetProps = {
  /** Mandatory: it is the accessible name of the dialog. */
  readonly title: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Whether clicking the backdrop closes it. Escape always does. */
  readonly isDismissable?: boolean;
  readonly children: ReactNode;
  /** The row of actions at the bottom, usually Buttons. */
  readonly footer?: ReactNode;
};

export function Sheet({
  title,
  isOpen,
  onOpenChange,
  isDismissable = true,
  children,
  footer,
}: SheetProps) {
  return (
    <ModalOverlay
      className="nv-Sheet-overlay"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={isDismissable}
    >
      <Modal className="nv-Sheet-modal">
        <AriaDialog className="nv-Sheet">
          <div className="nv-Sheet-grabber" aria-hidden="true" />
          <Heading slot="title" className="nv-Sheet-heading">
            {title}
          </Heading>
          <div className="nv-Sheet-body">{children}</div>
          {footer === undefined ? null : (
            <div className="nv-Sheet-footer">{footer}</div>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

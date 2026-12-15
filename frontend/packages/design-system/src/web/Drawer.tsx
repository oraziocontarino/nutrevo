/**
 * Drawer — the panel that slides in from the side, and the reason the
 * responsive navigation can stop being a squashed sidebar.
 *
 * Built on RAC's `ModalOverlay` + `Modal` + `Dialog`, never on a `<div>` with a
 * class: the focus trap, Escape, the click outside, `aria-modal`, the scroll
 * lock underneath and the return of focus to whatever opened it all come from
 * the library. A hand-rolled panel gets none of them, and the parts it misses
 * are exactly the parts nobody notices missing until they cannot use the app.
 *
 * `title` is mandatory because it is the accessible name of the dialog, and a
 * navigation drawer with no name is announced as "dialog".
 *
 * Platform note: there is no mobile twin, on purpose. On a phone the primary
 * navigation is `TabBar`; a drawer stacked on top of a tab bar gives two
 * answers to "where am I", which is the thing that makes an app feel confused.
 * See `mobile/parity.test.ts`, where the asymmetry is written down.
 */
import type { ReactNode } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import "./Drawer.css";

/** Which edge it comes from. Logical, not left/right. */
export type DrawerSide = "start" | "end";

export type DrawerProps = {
  /** Mandatory: it is the accessible name of the dialog. */
  readonly title: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  readonly side?: DrawerSide;
  /** Whether clicking the backdrop closes it. Escape always does. */
  readonly isDismissable?: boolean;
  /** Next to the title: the close button, usually an `IconButton`. */
  readonly headerEnd?: ReactNode;
  readonly children: ReactNode;
};

export function Drawer({
  title,
  isOpen,
  onOpenChange,
  side = "start",
  isDismissable = true,
  headerEnd,
  children,
}: DrawerProps) {
  return (
    <ModalOverlay
      className="nv-Drawer-overlay"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={isDismissable}
    >
      <Modal className={`nv-Drawer-modal nv-Drawer-modal--${side}`}>
        <AriaDialog className="nv-Drawer">
          <div className="nv-Drawer-header">
            <Heading slot="title" className="nv-Drawer-heading">
              {title}
            </Heading>
            {headerEnd === undefined ? null : (
              <div className="nv-Drawer-headerEnd">{headerEnd}</div>
            )}
          </div>
          <div className="nv-Drawer-body">{children}</div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}

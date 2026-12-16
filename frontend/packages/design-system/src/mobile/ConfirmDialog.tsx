/**
 * ConfirmDialog — a Dialog for a gesture that cannot be taken back.
 *
 * Platform note: `Dialog` is a bottom sheet here and a centred panel on the
 * web, so this is too. Every prop is written exactly as on the web — `heading`,
 * `consequence`, `confirmLabel`, `cancelLabel`, `onConfirm`, `onCancel`,
 * `isPending`, `isConfirmDisabled`, `children`.
 *
 * As on the web, `consequence` is required and is not called `description`: a
 * name is a brief, and this one asks for what will actually happen rather than
 * «Sei sicuro?».
 */
import type { ReactNode } from "react";
import { StyleSheet, Text } from "react-native";
import { typography } from "../tokens";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { useTheme } from "./themeContext";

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

const styles = StyleSheet.create({
  consequence: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    lineHeight: typography.size.md * typography.lineHeight.normal,
  },
});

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
  const theme = useTheme();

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
      <Text style={[styles.consequence, { color: theme.colors.text }]}>
        {consequence}
      </Text>
      {children}
    </Dialog>
  );
}

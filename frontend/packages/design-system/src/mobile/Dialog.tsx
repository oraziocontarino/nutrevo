/**
 * Dialog — a modal bottom sheet.
 *
 * Platform note: the web twin is a centred dialog. A centred dialog over a
 * phone keyboard is unusable, so here the same props produce a sheet sliding
 * up from the bottom. `heading`, `isOpen`, `onOpenChange`, `isDismissable`,
 * `children` and `footer` are written exactly as on the web.
 *
 * `Modal` gives the hardware back button (`onRequestClose`) and the focus trap
 * the platform knows how to do; `accessibilityViewIsModal` hides what is
 * behind from the screen reader, which is what `aria-modal` does on the web.
 */
import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { radii, spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type DialogProps = {
  /** Mandatory: a dialog without a heading has no accessible name. */
  readonly heading: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Whether pressing the backdrop closes it. The back button always does. */
  readonly isDismissable?: boolean;
  readonly children: ReactNode;
  /** The row of actions at the bottom, usually Buttons. */
  readonly footer?: ReactNode;
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "90%",
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  grabber: {
    alignSelf: "center",
    width: spacing.xxl,
    height: spacing.xs,
    borderRadius: radii.pill,
  },
  heading: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.lg,
    fontWeight: "600",
    lineHeight: typography.size.lg * typography.lineHeight.tight,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
});

export function Dialog({
  heading,
  isOpen,
  onOpenChange,
  isDismissable = true,
  children,
  footer,
}: DialogProps) {
  const theme = useTheme();
  const close = (): void => onOpenChange(false);

  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      onRequestClose={close}
    >
      <Pressable
        accessible={false}
        style={[styles.backdrop, { backgroundColor: theme.colors.scrim }]}
        {...(isDismissable ? { onPress: close } : {})}
      >
        <Pressable
          accessibilityViewIsModal
          accessibilityRole="none"
          accessibilityLabel={heading}
          style={[
            styles.sheet,
            { backgroundColor: theme.colors.surfaceRaised },
          ]}
        >
          <View
            accessible={false}
            style={[styles.grabber, { backgroundColor: theme.colors.border }]}
          />
          <Text
            accessibilityRole="header"
            style={[styles.heading, { color: theme.colors.text }]}
          >
            {heading}
          </Text>
          <View>{children}</View>
          {footer === undefined ? null : (
            <View style={styles.footer}>{footer}</View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

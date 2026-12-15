/**
 * Sheet — the panel that rises from the bottom, where the filters live.
 *
 * Platform note: a React Native `Modal` with `animationType="slide"` where the
 * web twin is react-aria's `ModalOverlay` + `Modal` + `Dialog`. The hardware
 * back button closes it (`onRequestClose`), `accessibilityViewIsModal` hides
 * what is behind from the screen reader — which is what `aria-modal` does on
 * the web — and the body scrolls inside a fixed maximum height. Same props,
 * plus the bottom inset React Native cannot read from `env()`.
 *
 * The grabber at the top is a drawing: it says "this panel can be dismissed"
 * to the eye, and the back button says it to everyone else.
 */
import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { radii, spacing, typography } from "../tokens";
import { useTheme } from "./themeContext";

export type SheetProps = {
  /** Mandatory: it is the accessible name of the dialog. */
  readonly title: string;
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
  /** Whether pressing the backdrop closes it. The back button always does. */
  readonly isDismissable?: boolean;
  readonly children: ReactNode;
  /** The row of actions at the bottom, usually Buttons. */
  readonly footer?: ReactNode;
  /** Platform-only: `useSafeAreaInsets().bottom`, passed by the application. */
  readonly safeAreaInset?: number;
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    maxHeight: "85%",
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  grabber: {
    alignSelf: "center",
    // The handle's own geometry: the usual thumb-wide bar.
    width: 36,
    height: 4,
    borderRadius: radii.pill,
  },
  heading: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.lg,
    fontWeight: "600",
    lineHeight: typography.size.lg * typography.lineHeight.tight,
  },
  body: { flexShrink: 1 },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
});

export function Sheet({
  title,
  isOpen,
  onOpenChange,
  isDismissable = true,
  children,
  footer,
  safeAreaInset = 0,
}: SheetProps) {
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
          accessibilityLabel={title}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surfaceRaised,
              paddingBottom: spacing.xl + safeAreaInset,
            },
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
            {title}
          </Text>
          <ScrollView style={styles.body}>{children}</ScrollView>
          {footer === undefined ? null : (
            <View style={styles.footer}>{footer}</View>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

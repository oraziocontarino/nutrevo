/**
 * ListBoxItem — one option of a `ListBox`.
 *
 * `textValue` is the accessible name when `children` is not plain text — on
 * the web it also feeds typeahead, which does not exist here. A selected item
 * is bolder and carries a tick, not only a tint.
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { iconSizes, spacing, touchTargets } from "../tokens";
import { TickIcon } from "./icons";
import { useListBox } from "./listBoxContext";
import { useTheme } from "./themeContext";

export type ListBoxItemProps = {
  readonly id: string;
  readonly textValue: string;
  readonly children: ReactNode;
  readonly isDisabled?: boolean;
};

const styles = StyleSheet.create({
  root: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    minHeight: touchTargets.minimum,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  content: { flexShrink: 1 },
});

export function ListBoxItem({
  id,
  textValue,
  children,
  isDisabled = false,
}: ListBoxItemProps) {
  const theme = useTheme();
  const list = useListBox();
  const isSelected = list?.isSelected(id) === true;
  const isSelectable = list !== null && list.selectionMode !== "none";

  return (
    <Pressable
      accessibilityRole={isSelectable ? "checkbox" : "text"}
      accessibilityLabel={textValue}
      accessibilityState={{
        disabled: isDisabled,
        selected: isSelected,
        ...(isSelectable ? { checked: isSelected } : {}),
      }}
      disabled={isDisabled || !isSelectable}
      onPress={() => list?.toggle(id)}
      style={({ pressed }) => [
        styles.root,
        {
          backgroundColor: pressed ? theme.colors.surfaceSunken : "transparent",
          opacity: isDisabled ? 0.5 : 1,
        },
      ]}
    >
      <View style={styles.content}>{children}</View>
      {isSelected ? (
        <TickIcon size={iconSizes.md} color={theme.colors.accent} />
      ) : null}
    </Pressable>
  );
}

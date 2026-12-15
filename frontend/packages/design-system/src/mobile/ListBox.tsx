/**
 * ListBox — a list of options with optional single or multiple selection.
 *
 * Platform note: no arrow keys, no typeahead — there is no keyboard to serve.
 * The roles (`list`, and `accessibilityState.selected` on each item) and the
 * props are the web twin's, down to `ListBoxSelection`.
 *
 * "Select all" is a hardware-keyboard shortcut, so on a phone it rarely fires;
 * the prop shape stays identical all the same, and a `{ type: "all" }` coming
 * from the application is honoured — every item reads as selected.
 */
import { Children, useMemo, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { spacing, typography } from "../tokens";
import { ListBoxContext, type ListBoxState } from "./listBoxContext";
import { useTheme } from "./themeContext";
import { type ListBoxSelection } from "../web/listBoxSelection";

export type ListBoxProps = {
  /** The accessible name of the list. */
  readonly label: string;
  readonly selectionMode?: "none" | "single" | "multiple";
  readonly selectedKeys?: ListBoxSelection;
  readonly onSelectionChange?: (selection: ListBoxSelection) => void;
  /** Shown when there are no items. */
  readonly emptyLabel: string;
  /** The `ListBoxItem` elements. */
  readonly children: ReactNode;
};

const styles = StyleSheet.create({
  empty: {
    padding: spacing.lg,
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    textAlign: "center",
  },
});

const keysOf = (selection: ListBoxSelection | undefined): readonly string[] =>
  selection === undefined || selection.type === "all" ? [] : selection.keys;

export function ListBox({
  label,
  selectionMode = "none",
  selectedKeys,
  onSelectionChange,
  emptyLabel,
  children,
}: ListBoxProps) {
  const theme = useTheme();
  const isEmpty = Children.count(children) === 0;

  const state: ListBoxState = useMemo(() => {
    const current = keysOf(selectedKeys);
    const everything = selectedKeys?.type === "all";

    return {
      selectionMode,
      isSelected: (id) => everything || current.includes(id),
      toggle: (id) => {
        if (selectionMode === "none" || onSelectionChange === undefined) return;
        if (selectionMode === "single") {
          onSelectionChange({ type: "keys", keys: [id] });
          return;
        }
        const base = everything ? [] : current;
        onSelectionChange({
          type: "keys",
          keys: base.includes(id)
            ? base.filter((key) => key !== id)
            : [...base, id],
        });
      },
    };
  }, [selectedKeys, selectionMode, onSelectionChange]);

  if (isEmpty) {
    return (
      <View accessibilityRole="list" accessibilityLabel={label}>
        <Text style={[styles.empty, { color: theme.colors.textMuted }]}>
          {emptyLabel}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView accessibilityRole="list" accessibilityLabel={label}>
      <ListBoxContext value={state}>{children}</ListBoxContext>
    </ScrollView>
  );
}

/**
 * Tabs — one panel visible at a time.
 *
 * Platform note: there are no arrow keys to move between tabs on a phone, so
 * the keyboard half of react-aria's `Tabs` has no twin. What stays is the
 * roles (`tablist`, `tab`, with `accessibilityState.selected`), one panel
 * rendered at a time, and the very same props.
 */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { spacing, touchTargets, typography } from "../tokens";
import { useTheme } from "./themeContext";
import type { ReactNode } from "react";

export type TabItem = {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
};

export type TabsProps = {
  /** The accessible name of the tab list, e.g. "Sezioni della scheda". */
  readonly label: string;
  readonly items: readonly TabItem[];
  readonly selectedKey?: string;
  readonly onSelectionChange?: (key: string) => void;
};

const styles = StyleSheet.create({
  list: { flexDirection: "row", gap: spacing.xs },
  tab: {
    minHeight: touchTargets.minimum,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
  label: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  panel: { paddingTop: spacing.lg },
});

export function Tabs({
  label,
  items,
  selectedKey,
  onSelectionChange,
}: TabsProps) {
  const theme = useTheme();
  const [uncontrolled, setUncontrolled] = useState<string | undefined>(
    undefined,
  );
  const fallback = items[0]?.id;
  const active = selectedKey ?? uncontrolled ?? fallback;
  const panel = items.find((item) => item.id === active);

  const select = (id: string): void => {
    if (selectedKey === undefined) setUncontrolled(id);
    onSelectionChange?.(id);
  };

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        accessibilityLabel={label}
        contentContainerStyle={styles.list}
      >
        {items.map((item) => {
          const isSelected = item.id === active;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: isSelected }}
              onPress={() => select(item.id)}
              style={[
                styles.tab,
                {
                  borderBottomWidth: theme.borderWidths.thick,
                  borderBottomColor: isSelected
                    ? theme.colors.accent
                    : "transparent",
                },
              ]}
            >
              <Text
                style={[
                  styles.label,
                  {
                    color: isSelected
                      ? theme.colors.accent
                      : theme.colors.textMuted,
                  },
                ]}
              >
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {panel === undefined ? null : (
        <View style={styles.panel}>{panel.content}</View>
      )}
    </View>
  );
}

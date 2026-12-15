/**
 * ChipGroup — a row of `FilterChip`s that scrolls sideways on a narrow screen
 * instead of wrapping into three cramped lines.
 *
 * The group has a name, so a screen reader announces "Specie, gruppo" before
 * reading the chips instead of reading eight unrelated buttons.
 *
 * Platform note: a horizontal `ScrollView` where the web twin is an
 * `overflow-x` container. React Native has no scrollbar to hide by stylesheet
 * and no `scroll-snap`: both come as props here. Same props as the web.
 */
import type { ReactNode } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { spacing } from "../tokens";

export type ChipGroupProps = {
  /** The accessible name of the group, already translated: "Specie". */
  readonly label: string;
  /** The chips, usually `FilterChip`s. */
  readonly children: ReactNode;
};

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
});

export function ChipGroup({ label, children }: ChipGroupProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      snapToAlignment="start"
      decelerationRate="fast"
      accessibilityRole="none"
      accessibilityLabel={label}
      contentContainerStyle={styles.row}
    >
      {children}
    </ScrollView>
  );
}

/**
 * CriterionRow — one of the seven criteria, expandable.
 *
 * Icon (passed in, never drawn here), title, verbal subtitle, value with its
 * unit, level dot with its word, and the ScaleBar once expanded.
 *
 * Primitives only: no CriterionScore, no domain object. `direction` and
 * `level` are decided in contracts/src/domain and arrive already computed; the
 * row only shows them. The level is never told by colour alone — `levelLabel`
 * sits next to the dot.
 *
 * Platform note: react-aria's `Disclosure` owns the button, the
 * `aria-expanded` and the region. Here the trigger is a `Pressable` carrying
 * `accessibilityState={{ expanded }}`, the panel is simply not rendered while
 * closed, and `LayoutAnimation` smooths the change — controlled, uncontrolled
 * and the `onExpandedChange` callback behave exactly as on the web.
 */
import { useState, type ReactNode } from "react";
import {
  LayoutAnimation,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { durations, iconSizes, radii, spacing, typography } from "../tokens";
import { ChevronIcon } from "./icons";
import { ScaleBar, type ScaleBarProps } from "./ScaleBar";
import { useTheme } from "./themeContext";
import { type Direction, type Level } from "./types";

export type CriterionRowProps = {
  /** The title of the criterion, already translated. */
  readonly label: string;
  /** The verbal sentence under the title, already translated. */
  readonly subtitle?: string;
  /** The measured value with its unit, already formatted: "819 kcal/100 g". */
  readonly valueLabel: string;
  readonly level: Level;
  /** The word of the level: "Buono". Shown, not only coloured. */
  readonly levelLabel: string;
  /** Whether more is better or more is worse. Shown as a hint on the row. */
  readonly direction: Direction;
  /** The icon node: the application chooses it, this component places it. */
  readonly icon?: ReactNode;
  /** The bar shown once expanded. Omit it and the row has nothing to expand. */
  readonly scale?: ScaleBarProps;
  readonly isExpanded?: boolean;
  readonly defaultExpanded?: boolean;
  readonly onExpandedChange?: (isExpanded: boolean) => void;
};

const DOT = iconSizes.sm;

const styles = StyleSheet.create({
  root: { paddingVertical: spacing.sm, gap: spacing.sm },
  trigger: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  text: { flex: 1, gap: spacing.xxs },
  label: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.md,
    fontWeight: "600",
  },
  subtitle: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
  },
  value: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.sm,
    fontWeight: "600",
  },
  levelRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  dot: { width: DOT, height: DOT, borderRadius: radii.pill },
  levelLabel: {
    fontFamily: typography.family.sans,
    fontSize: typography.size.xs,
  },
  panel: { paddingTop: spacing.sm },
});

export function CriterionRow({
  label,
  subtitle,
  valueLabel,
  level,
  levelLabel,
  direction,
  icon,
  scale,
  isExpanded,
  defaultExpanded = false,
  onExpandedChange,
}: CriterionRowProps) {
  const theme = useTheme();
  const [uncontrolled, setUncontrolled] = useState(defaultExpanded);
  const expanded = isExpanded ?? uncontrolled;
  const canExpand = scale !== undefined;

  const toggle = (): void => {
    const next = !expanded;
    LayoutAnimation.configureNext({
      duration: durations.fast,
      update: { type: LayoutAnimation.Types.easeInEaseOut },
    });
    if (isExpanded === undefined) setUncontrolled(next);
    onExpandedChange?.(next);
  };

  return (
    <View style={styles.root}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: `${valueLabel}, ${levelLabel}` }}
        accessibilityState={{ expanded, disabled: !canExpand }}
        {...(subtitle === undefined ? {} : { accessibilityHint: subtitle })}
        disabled={!canExpand}
        onPress={toggle}
        style={styles.trigger}
      >
        {icon === undefined ? null : <View accessible={false}>{icon}</View>}
        <View style={styles.text}>
          <Text style={[styles.label, { color: theme.colors.text }]}>
            {label}
          </Text>
          {subtitle === undefined ? null : (
            <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
              {subtitle}
            </Text>
          )}
        </View>
        <View style={styles.text}>
          <Text style={[styles.value, { color: theme.colors.text }]}>
            {valueLabel}
          </Text>
          <View style={styles.levelRow}>
            <View
              accessible={false}
              style={[
                styles.dot,
                { backgroundColor: theme.colors.level[level] },
              ]}
            />
            <Text
              style={[styles.levelLabel, { color: theme.colors.textMuted }]}
            >
              {levelLabel}
            </Text>
          </View>
        </View>
        {canExpand ? (
          <ChevronIcon
            size={iconSizes.md}
            color={theme.colors.textMuted}
            isUp={expanded}
          />
        ) : null}
      </Pressable>
      {expanded && scale !== undefined ? (
        <View
          style={[
            styles.panel,
            // `direction` is a hint the app already worded; it changes the
            // emphasis of the panel edge, never the meaning of the numbers.
            {
              borderTopWidth: theme.borderWidths.hairline,
              borderTopColor:
                direction === "negative"
                  ? theme.colors.border
                  : theme.colors.borderStrong,
            },
          ]}
        >
          <ScaleBar {...scale} />
        </View>
      ) : null}
    </View>
  );
}
